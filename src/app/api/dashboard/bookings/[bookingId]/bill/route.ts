import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import {
  calculatePosFolioBalance,
  serializeCleanInvoice,
} from "@/services/pos";
import { createRazorpayAdvanceOrder } from "@/services/razorpay";

const billItemSchema = z.object({
  menuItemId: z.string().uuid().nullable().optional(),
  itemName: z.string().trim().min(1).max(160),
  quantity: z.number().int().min(1).max(100),
  unitPricePaise: z.number().int().min(0).max(10000000),
});

const saveDraftSchema = z.object({
  items: z.array(billItemSchema).max(200),
  extraChargesPaise: z.number().int().min(0).max(10000000).default(0),
  discountPaise: z.number().int().min(0).max(10000000).default(0),
  idempotencyKey: z.string().trim().max(120).optional(),
});

const finalizeActionSchema = saveDraftSchema.extend({
  action: z.enum(["FINALIZE_CASH", "CREATE_RAZORPAY_ORDER"]),
});

async function syncBookingDraftItems(
  serviceClient: ReturnType<typeof createServiceClient>,
  bookingId: string,
  items: z.infer<typeof billItemSchema>[],
  extraChargesPaise: number,
  discountPaise: number,
  billStatus: "DRAFT" | "FINALIZED"
) {
  const { data: booking } = await serviceClient
    .from("bookings")
    .select(
      "id, booking_code, guest_name, check_in_date, check_out_date, room_total_paise, advance_paid_paise, status, rooms(room_number, name)"
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) return null;

  await serviceClient.from("food_orders").delete().eq("booking_id", bookingId);

  if (items.length > 0) {
    const menuIds = items
      .map((i) => i.menuItemId)
      .filter((id): id is string => Boolean(id));
    const categoryMap = new Map<string, "FISH" | "CHICKEN" | "VEG" | "MALVANI_NASHTA">();
    if (menuIds.length > 0) {
      const { data: menuCats } = await serviceClient
        .from("food_menu")
        .select("id, category")
        .in("id", menuIds);
      for (const m of menuCats ?? []) {
        categoryMap.set(m.id, m.category);
      }
    }

    const nowIso = new Date().toISOString();
    await serviceClient.from("food_orders").insert(
      items.map((item) => ({
        booking_id: bookingId,
        menu_item_id: item.menuItemId ?? null,
        item_name_snapshot: item.itemName,
        category: (item.menuItemId && categoryMap.get(item.menuItemId)) || "VEG",
        quantity: item.quantity,
        unit_price_paise: item.unitPricePaise,
        total_price_paise: item.quantity * item.unitPricePaise,
        meal_slot: "LUNCH",
        scheduled_for: nowIso,
        is_custom_request: !item.menuItemId,
        status: billStatus === "FINALIZED" ? "SERVED" : "PENDING",
      }))
    );
  }

  const calc = calculatePosFolioBalance({
    roomTotalPaise: booking.room_total_paise,
    items,
    extraChargesPaise,
    discountPaise,
    advancePaidPaise: booking.advance_paid_paise,
  });

  await serviceClient
    .from("bookings")
    .update({
      food_total_paise: calc.foodTotalPaise,
      extra_charges_paise: calc.extraChargesPaise,
      discount_paise: calc.discountPaise,
      final_balance_paise: calc.baseBalanceDuePaise,
      bill_status: billStatus,
      bill_updated_at: new Date().toISOString(),
    })
    .eq("id", bookingId);

  return { booking, calc };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  if (!z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  const serviceClient = createServiceClient();
  const [{ data: booking }, { data: orders }, { data: menu }, { data: allOrders }] =
    await Promise.all([
      serviceClient
        .from("bookings")
        .select(
          "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, rooms(id, room_number, name, base_rate_paise)"
        )
        .eq("id", bookingId)
        .maybeSingle(),
      serviceClient
        .from("food_orders")
        .select("id, menu_item_id, item_name_snapshot, quantity, unit_price_paise")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: true }),
      serviceClient
        .from("food_menu")
        .select(
          "id, name_en, name_hi, name_mr, category, item_type, unit, price_paise, current_stock, low_stock_limit, image_url, is_available, show_on_booking_site"
        )
        .eq("is_available", true)
        .order("name_en", { ascending: true }),
      serviceClient
        .from("food_orders")
        .select("menu_item_id, quantity")
        .not("menu_item_id", "is", null),
    ]);

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const salesCounts: Record<string, number> = {};
  for (const row of allOrders ?? []) {
    if (!row.menu_item_id) continue;
    salesCounts[row.menu_item_id] =
      (salesCounts[row.menu_item_id] ?? 0) + (row.quantity ?? 1);
  }

  return NextResponse.json({
    booking,
    items: (orders ?? []).map((o) => ({
      menuItemId: o.menu_item_id,
      itemName: o.item_name_snapshot,
      quantity: o.quantity,
      unitPricePaise: o.unit_price_paise,
    })),
    menu: (menu ?? []).map((m) => ({
      ...m,
      sales_count: salesCounts[m.id] ?? 0,
    })),
  });
}

export async function PUT(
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
  const parsed = saveDraftSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid draft bill payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const serviceClient = createServiceClient();
  const { data: currentBooking } = await serviceClient
    .from("bookings")
    .select("id, bill_status")
    .eq("id", bookingId)
    .maybeSingle();

  if (!currentBooking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  if (currentBooking.bill_status === "FINALIZED") {
    return NextResponse.json(
      { error: "Bill is already finalized and locked." },
      { status: 409 }
    );
  }

  const result = await syncBookingDraftItems(
    serviceClient,
    bookingId,
    parsed.data.items,
    parsed.data.extraChargesPaise,
    parsed.data.discountPaise,
    "DRAFT"
  );

  if (!result) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const room = Array.isArray(result.booking.rooms)
    ? result.booking.rooms[0]
    : result.booking.rooms;

  return NextResponse.json({
    saved: true,
    billStatus: "DRAFT",
    balanceDuePaise: result.calc.baseBalanceDuePaise,
    invoice: serializeCleanInvoice({
      bookingCode: result.booking.booking_code,
      guestName: result.booking.guest_name,
      roomLabel: room ? `Room ${room.room_number} (${room.name})` : "Room",
      checkInDate: result.booking.check_in_date,
      checkOutDate: result.booking.check_out_date,
      billStatus: "DRAFT",
      roomTotalPaise: result.booking.room_total_paise,
      extraChargesPaise: parsed.data.extraChargesPaise,
      discountPaise: parsed.data.discountPaise,
      advancePaidPaise: result.booking.advance_paid_paise,
      items: parsed.data.items,
    }),
  });
}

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
  const parsed = finalizeActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bill action payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const serviceClient = createServiceClient();
  const { action, items, extraChargesPaise, discountPaise, idempotencyKey } =
    parsed.data;

  if (action === "FINALIZE_CASH") {
    const { data: existingBooking } = await serviceClient
      .from("bookings")
      .select(
        "id, booking_code, guest_name, check_in_date, check_out_date, room_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, bill_status, rooms(room_number, name)"
      )
      .eq("id", bookingId)
      .maybeSingle();

    if (!existingBooking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (existingBooking.bill_status === "FINALIZED") {
      const room = Array.isArray(existingBooking.rooms)
        ? existingBooking.rooms[0]
        : existingBooking.rooms;
      return NextResponse.json({
        finalized: true,
        alreadyFinalized: true,
        invoice: serializeCleanInvoice({
          bookingCode: existingBooking.booking_code,
          guestName: existingBooking.guest_name,
          roomLabel: room ? `Room ${room.room_number} (${room.name})` : "Room",
          checkInDate: existingBooking.check_in_date,
          checkOutDate: existingBooking.check_out_date,
          billStatus: "FINALIZED",
          roomTotalPaise: existingBooking.room_total_paise,
          extraChargesPaise: existingBooking.extra_charges_paise ?? 0,
          discountPaise: existingBooking.discount_paise,
          advancePaidPaise: existingBooking.advance_paid_paise,
          items,
        }),
      });
    }

    if (idempotencyKey) {
      const { data: existingPay } = await serviceClient
        .from("payments")
        .select("id")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();

      if (existingPay) {
        return NextResponse.json({ finalized: true, deduplicated: true });
      }
    }

    const synced = await syncBookingDraftItems(
      serviceClient,
      bookingId,
      items,
      extraChargesPaise,
      discountPaise,
      "FINALIZED"
    );

    if (!synced) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const { booking, calc } = synced;

    if (calc.baseBalanceDuePaise > 0) {
      await serviceClient.from("payments").insert({
        booking_id: bookingId,
        payment_type: "BALANCE",
        mode: "CASH",
        base_amount_paise: calc.baseBalanceDuePaise,
        convenience_fee_paise: 0,
        gross_amount_paise: calc.baseBalanceDuePaise,
        notes: "POS Cash Settlement",
        recorded_by: auth.userId,
        idempotency_key: idempotencyKey ?? null,
      });
    }

    // Deduct retail stock for RETAIL items in the finalized bill
    const menuIds = items
      .map((i) => i.menuItemId)
      .filter((id): id is string => Boolean(id));
    if (menuIds.length > 0) {
      const { data: menuRows } = await serviceClient
        .from("food_menu")
        .select("id, item_type, current_stock")
        .in("id", menuIds);

      const menuMap = new Map((menuRows ?? []).map((m) => [m.id, m]));
      for (const item of items) {
        if (!item.menuItemId) continue;
        const m = menuMap.get(item.menuItemId);
        if (m && m.item_type === "RETAIL") {
          const nextStock = Math.max(0, (m.current_stock ?? 0) - item.quantity);
          await serviceClient
            .from("food_menu")
            .update({ current_stock: nextStock })
            .eq("id", m.id);
        }
      }
    }

    await serviceClient
      .from("bookings")
      .update({
        advance_paid_paise:
          booking.advance_paid_paise + calc.baseBalanceDuePaise,
        final_balance_paise: 0,
        bill_status: "FINALIZED",
        status: "CHECKED_OUT",
        bill_updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId);

    const room = Array.isArray(booking.rooms)
      ? booking.rooms[0]
      : booking.rooms;

    return NextResponse.json({
      finalized: true,
      invoice: serializeCleanInvoice({
        bookingCode: booking.booking_code,
        guestName: booking.guest_name,
        roomLabel: room ? `Room ${room.room_number} (${room.name})` : "Room",
        checkInDate: booking.check_in_date,
        checkOutDate: booking.check_out_date,
        billStatus: "FINALIZED",
        roomTotalPaise: booking.room_total_paise,
        extraChargesPaise,
        discountPaise,
        advancePaidPaise: booking.advance_paid_paise,
        items,
      }),
    });
  }

  // CREATE_RAZORPAY_ORDER
  const synced = await syncBookingDraftItems(
    serviceClient,
    bookingId,
    items,
    extraChargesPaise,
    discountPaise,
    "DRAFT"
  );

  if (!synced) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const { booking, calc } = synced;
  if (calc.baseBalanceDuePaise <= 0) {
    return NextResponse.json(
      { error: "Balance due is zero; no online payment needed" },
      { status: 400 }
    );
  }

  const order = await createRazorpayAdvanceOrder({
    amountPaise: calc.onlineGrossUp.grossAmountPaise,
    receipt: `${booking.booking_code}-BAL`,
    notes: {
      bookingId: booking.id,
      bookingCode: booking.booking_code,
      paymentType: "BALANCE",
      baseAmountPaise: String(calc.onlineGrossUp.baseAmountPaise),
      convenienceFeePaise: String(calc.onlineGrossUp.convenienceFeePaise),
    },
  });

  await serviceClient
    .from("bookings")
    .update({ razorpay_order_id: order.id })
    .eq("id", booking.id);

  return NextResponse.json({
    orderId: order.id,
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
    baseAmountPaise: calc.onlineGrossUp.baseAmountPaise,
    convenienceFeePaise: calc.onlineGrossUp.convenienceFeePaise,
    grossAmountPaise: calc.onlineGrossUp.grossAmountPaise,
  });
}
