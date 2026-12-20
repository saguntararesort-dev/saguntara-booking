import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";
import {
  calculateSplitCheckoutTotals,
  serializeCleanInvoice,
  type RoomChargeLine,
} from "@/services/pos";

const splitCheckoutSchema = z.object({
  departingBookingRoomIds: z.array(z.string().uuid()).min(1),
  actualCheckOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  assignedOrderIds: z.array(z.string().uuid()).default([]),
  sharedFoodSplitPaise: z.number().int().min(0).max(10000000).default(0),
  paymentMode: z.enum(["CASH", "UPI_QR"]).default("CASH"),
  templateId: z
    .enum(["COASTAL_CLASSIC", "MINIMAL_MODERN", "WARM_KONKAN"])
    .default("COASTAL_CLASSIC"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  if (!z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = splitCheckoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid split checkout payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  let serviceClient = createServiceClient();

  let [{ data: booking, error: bookingErr }, { data: allBookingRooms }, { data: allOrders }] =
    await Promise.all([
      serviceClient
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle(),
      serviceClient
        .from("booking_rooms")
        .select("*, rooms(room_number, name)")
        .eq("booking_id", bookingId),
      serviceClient
        .from("food_orders")
        .select("*")
        .eq("booking_id", bookingId),
    ]);

  if (bookingErr) {
    serviceClient = (await createClient()) as unknown as ReturnType<
      typeof createServiceClient
    >;
    const retry = await Promise.all([
      serviceClient
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle(),
      serviceClient
        .from("booking_rooms")
        .select("*, rooms(room_number, name)")
        .eq("booking_id", bookingId),
      serviceClient
        .from("food_orders")
        .select("*")
        .eq("booking_id", bookingId),
    ]);
    booking = retry[0].data;
    bookingErr = retry[0].error;
    allBookingRooms = retry[1].data;
    allOrders = retry[2].data;
  }

  if (bookingErr) {
    return NextResponse.json({ error: bookingErr.message }, { status: 500 });
  }
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const activeRooms = (allBookingRooms ?? []).filter(
    (br) => br.status !== "CHECKED_OUT" && br.status !== "CANCELLED"
  );
  const departingRooms = activeRooms.filter((br) =>
    input.departingBookingRoomIds.includes(br.id)
  );
  const remainingRooms = activeRooms.filter(
    (br) => !input.departingBookingRoomIds.includes(br.id)
  );

  if (departingRooms.length === 0) {
    return NextResponse.json(
      { error: "Select at least one active room to check out early" },
      { status: 400 }
    );
  }
  if (remainingRooms.length === 0) {
    return NextResponse.json(
      {
        error:
          "All rooms selected. Use standard Finalize & Check-Out for full group checkout.",
      },
      { status: 400 }
    );
  }
  if (
    input.actualCheckOutDate <= booking.check_in_date ||
    input.actualCheckOutDate > booking.check_out_date
  ) {
    return NextResponse.json(
      {
        error:
          "Actual checkout date must be after check-in and on or before original check-out.",
      },
      { status: 400 }
    );
  }

  const assignedOrders = (allOrders ?? []).filter((o) =>
    input.assignedOrderIds.includes(o.id)
  );
  const assignedFoodTotalPaise = assignedOrders.reduce(
    (sum, o) => sum + o.total_price_paise,
    0
  );

  const totals = calculateSplitCheckoutTotals({
    departingRooms: departingRooms.map((r) => ({
      nightlyRatePaise: r.nightly_rate_paise,
      checkInDate: r.check_in_date,
    })),
    actualCheckOutDate: input.actualCheckOutDate,
    assignedFoodTotalPaise,
    sharedFoodSplitPaise: input.sharedFoodSplitPaise,
  });

  // 1. Free departing rooms on availability calendar for remaining dates
  await serviceClient
    .from("booking_rooms")
    .update({
      check_out_date: input.actualCheckOutDate,
      status: "CHECKED_OUT",
    })
    .in(
      "id",
      departingRooms.map((r) => r.id)
    );

  // 2. Create independent settled split booking + invoice + payment
  const splitSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const splitCode = `${booking.booking_code}-S${splitSuffix}`;
  const splitInvoiceNumber = `INV-${splitCode.replace(/^SGT-/, "")}`;
  const nowIso = new Date().toISOString();

  const { data: splitBooking, error: splitErr } = await serviceClient
    .from("bookings")
    .insert({
      booking_code: splitCode,
      homestay_id: booking.homestay_id,
      room_id: departingRooms[0].room_id,
      guest_name: `${booking.guest_name} (Split Checkout)`,
      guest_phone: booking.guest_phone,
      guest_email: booking.guest_email,
      check_in_date: booking.check_in_date,
      check_out_date: input.actualCheckOutDate,
      adults: 1,
      children: 0,
      status: "CHECKED_OUT",
      source: booking.source,
      room_total_paise: totals.departingRoomTotalPaise,
      food_total_paise: totals.departingFoodTotalPaise,
      extra_charges_paise: 0,
      discount_paise: 0,
      advance_amount_paise: 0,
      advance_paid_paise: 0,
      final_balance_paise: 0,
      bill_status: "FINALIZED",
      is_locked: true,
      bill_updated_at: nowIso,
      notes: `Partial split checkout from ${booking.booking_code}`,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (splitErr || !splitBooking) {
    return NextResponse.json(
      { error: "Failed to create settled split checkout record" },
      { status: 500 }
    );
  }

  // 3. Move assigned food_orders to split booking
  if (assignedOrders.length > 0) {
    await serviceClient
      .from("food_orders")
      .update({ booking_id: splitBooking.id, status: "SERVED" })
      .in(
        "id",
        assignedOrders.map((o) => o.id)
      );
  }

  if (input.sharedFoodSplitPaise > 0) {
    await serviceClient.from("food_orders").insert({
      booking_id: splitBooking.id,
      menu_item_id: null,
      item_name_snapshot: "Shared Food & Beverage Split",
      category: "VEG",
      quantity: 1,
      unit_price_paise: input.sharedFoodSplitPaise,
      total_price_paise: input.sharedFoodSplitPaise,
      meal_slot: "LUNCH",
      scheduled_for: nowIso,
      order_date: input.actualCheckOutDate,
      is_custom_request: true,
      status: "SERVED",
    });
  }

  // 4. Record settled payment on split booking
  await serviceClient.from("payments").insert({
    booking_id: splitBooking.id,
    payment_type: "BALANCE",
    mode: input.paymentMode,
    status: "CAPTURED",
    base_amount_paise: totals.departingGrandTotalPaise,
    convenience_fee_paise: 0,
    gross_amount_paise: totals.departingGrandTotalPaise,
    verified_at: nowIso,
    recorded_by: auth.userId,
    notes: `Partial split checkout settled (${splitCode})`,
  });

  // 5. Build & persist settled invoice for departing rooms
  const departingRoomLines: RoomChargeLine[] = departingRooms.map((br) => {
    const rm = Array.isArray(br.rooms) ? br.rooms[0] : br.rooms;
    return {
      bookingRoomId: br.id,
      roomId: br.room_id,
      roomNumber: rm?.room_number ?? "",
      roomName: rm?.name ?? "Room",
      selectedMode: br.selected_mode,
      status: "CHECKED_OUT",
      nights: totals.actualNights,
      nightlyRatePaise: br.nightly_rate_paise,
      totalPaise: br.nightly_rate_paise * totals.actualNights,
    };
  });

  const splitInvoiceItems = [
    ...assignedOrders.map((o) => ({
      itemName: o.item_name_snapshot,
      quantity: o.quantity,
      unitPricePaise: o.unit_price_paise,
      weightKg: o.weight_kg,
      isCookingService: o.is_cooking_service,
      orderDate: o.order_date ?? booking.check_in_date,
    })),
    ...(input.sharedFoodSplitPaise > 0
      ? [
          {
            itemName: "Shared Food & Beverage Split",
            quantity: 1,
            unitPricePaise: input.sharedFoodSplitPaise,
            orderDate: input.actualCheckOutDate,
          },
        ]
      : []),
  ];

  const splitInvoice = serializeCleanInvoice({
    invoiceNumber: splitInvoiceNumber,
    templateId: input.templateId,
    editedAt: nowIso,
    bookingCode: splitCode,
    guestName: booking.guest_name,
    roomLabel: departingRoomLines
      .map((r) => `Room ${r.roomNumber} (${r.roomName})`)
      .join(", "),
    checkInDate: booking.check_in_date,
    checkOutDate: input.actualCheckOutDate,
    billStatus: "FINALIZED",
    roomTotalPaise: totals.departingRoomTotalPaise,
    extraChargesPaise: 0,
    discountPaise: 0,
    advancePaidPaise: 0,
    roomLines: departingRoomLines,
    items: splitInvoiceItems,
  });

  await serviceClient.from("invoices").insert({
    booking_id: splitBooking.id,
    invoice_number: splitInvoiceNumber,
    template_id: input.templateId,
    status: "FINALIZED",
    edited_by: auth.userId,
    edited_at: nowIso,
    finalized_at: nowIso,
  });

  // 6. Update main booking with remaining rooms & remaining food
  const remainingRoomTotalPaise = remainingRooms.reduce((sum, br) => {
    const n = Math.max(
      1,
      Math.round(
        (new Date(br.check_out_date).getTime() -
          new Date(br.check_in_date).getTime()) /
          86400000
      ) || 1
    );
    return sum + br.nightly_rate_paise * n;
  }, 0);

  const remainingOrders = (allOrders ?? []).filter(
    (o) => !input.assignedOrderIds.includes(o.id)
  );
  const remainingFoodTotalPaise = remainingOrders.reduce(
    (sum, o) => sum + o.total_price_paise,
    0
  );
  const updatedDiscountPaise =
    (booking.discount_paise ?? 0) + input.sharedFoodSplitPaise;
  const remainingFinalBalancePaise = Math.max(
    0,
    remainingRoomTotalPaise +
      remainingFoodTotalPaise +
      (booking.extra_charges_paise ?? 0) -
      updatedDiscountPaise -
      booking.advance_paid_paise
  );

  await serviceClient
    .from("bookings")
    .update({
      room_id: remainingRooms[0].room_id,
      room_total_paise: remainingRoomTotalPaise,
      food_total_paise: remainingFoodTotalPaise,
      discount_paise: updatedDiscountPaise,
      final_balance_paise: remainingFinalBalancePaise,
      bill_updated_at: nowIso,
    })
    .eq("id", bookingId);

  await writeAuditLog({
    homestayId: booking.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "SPLIT_PARTIAL_CHECKOUT",
    entityType: "booking",
    entityId: bookingId,
    reason: `Partial early checkout for ${departingRoomLines.map((r) => r.roomNumber).join(", ")} on ${input.actualCheckOutDate}`,
    metadata: {
      splitBookingId: splitBooking.id,
      splitInvoiceNumber,
      departingGrandTotalPaise: totals.departingGrandTotalPaise,
      remainingRoomTotalPaise,
    },
  });

  return NextResponse.json({
    splitBookingId: splitBooking.id,
    splitInvoice,
    remainingRoomTotalPaise,
    remainingFoodTotalPaise,
    remainingFinalBalancePaise,
  });
}
