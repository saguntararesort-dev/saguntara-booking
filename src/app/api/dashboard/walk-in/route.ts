import { NextResponse } from "next/server";
import crypto from "crypto";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { walkInBookingSchema } from "@/lib/validations/dashboard";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { calculateRoomPricing } from "@/services/pricing";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = walkInBookingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid walk-in booking payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const targetRoomIds = Array.from(
    new Set(input.roomIds ?? (input.roomId ? [input.roomId] : []))
  );
  const serviceClient = createServiceClient();

  let [{ data: rooms, error: roomsError }, { data: seasonalRates }] =
    await Promise.all([
      serviceClient
        .from("rooms")
        .select("*")
        .in("id", targetRoomIds)
        .eq("is_active", true),
      serviceClient
        .from("seasonal_pricing")
        .select("room_id, start_date, end_date, nightly_rate_paise")
        .in("room_id", targetRoomIds)
        .lte("start_date", input.checkOutDate)
        .gte("end_date", input.checkInDate),
    ]);

  let dbClient = serviceClient;
  if (roomsError) {
    const userClient = await createClient();
    const [retryRooms, retrySeasons] = await Promise.all([
      userClient
        .from("rooms")
        .select("*")
        .in("id", targetRoomIds)
        .eq("is_active", true),
      userClient
        .from("seasonal_pricing")
        .select("room_id, start_date, end_date, nightly_rate_paise")
        .in("room_id", targetRoomIds)
        .lte("start_date", input.checkOutDate)
        .gte("end_date", input.checkInDate),
    ]);
    if (!retryRooms.error) {
      rooms = retryRooms.data;
      seasonalRates = retrySeasons.data;
      roomsError = null;
      dbClient = userClient;
    } else {
      return NextResponse.json(
        { error: `Failed to verify selected rooms: ${roomsError.message}` },
        { status: 500 }
      );
    }
  }

  if (!rooms || rooms.length !== targetRoomIds.length) {
    return NextResponse.json(
      { error: "One or more selected rooms not found or inactive" },
      { status: 404 }
    );
  }

  const totalMaxAdults = rooms.reduce((s, r) => s + r.max_adults, 0);
  const totalMaxChildren = rooms.reduce((s, r) => s + r.max_children, 0);
  if (input.adults > totalMaxAdults || input.children > totalMaxChildren) {
    return NextResponse.json(
      { error: "Selected rooms occupancy limit exceeded" },
      { status: 400 }
    );
  }

  let combinedRoomTotalPaise = 0;
  let nights = 1;
  const roomBookingsPayload: Array<{
    room_id: string;
    check_in_date: string;
    check_out_date: string;
    nightly_rate_paise: number;
    selected_mode: "AC" | "NON_AC";
  }> = [];

  for (let idx = 0; idx < rooms.length; idx++) {
    const r = rooms[idx];
    const overrideDates = input.roomDates?.[r.id];
    const roomCheckIn = overrideDates?.checkInDate ?? input.checkInDate;
    const roomCheckOut = overrideDates?.checkOutDate ?? input.checkOutDate;
    if (roomCheckOut <= roomCheckIn) {
      return NextResponse.json(
        { error: `Invalid stay dates for Room ${r.room_number}` },
        { status: 400 }
      );
    }

    const requestedMode = input.roomModes?.[r.id] ?? r.category;
    const effectiveMode: "AC" | "NON_AC" =
      requestedMode === "NON_AC" && r.allow_ac_switch && r.non_ac_rate_paise
        ? "NON_AC"
        : r.category;
    const effectiveBaseRate =
      effectiveMode === "NON_AC" && r.non_ac_rate_paise
        ? r.non_ac_rate_paise
        : r.base_rate_paise;
    const roomSeasons = (seasonalRates ?? []).filter((s) => s.room_id === r.id);
    const pricing = calculateRoomPricing({
      baseRatePaise: effectiveBaseRate,
      weekendRatePaise:
        effectiveMode === "NON_AC" ? null : r.weekend_rate_paise,
      extraAdultRatePaise: r.extra_adult_rate_paise,
      adults: idx === 0 ? input.adults : 1,
      checkInDate: roomCheckIn,
      checkOutDate: roomCheckOut,
      seasonalRates: roomSeasons,
      discountEnabled: r.discount_enabled,
      discountPercent: r.discount_percent,
    });
    if (idx === 0) nights = pricing.nights;
    combinedRoomTotalPaise += pricing.roomTotalPaise;
    roomBookingsPayload.push({
      room_id: r.id,
      check_in_date: roomCheckIn,
      check_out_date: roomCheckOut,
      nightly_rate_paise: Math.round(pricing.roomTotalPaise / pricing.nights),
      selected_mode: effectiveMode,
    });
  }

  // Add Extra Mattress charges (₹500 / night per mattress)
  const extraMattressTotalPaise = input.extraMattressQty * 50000 * nights;
  combinedRoomTotalPaise += extraMattressTotalPaise;

  const isDirectWalkIn =
    input.paymentAction === "WALK_IN_DIRECT" ||
    input.bookingType === "DIRECT_WALK_IN";
  const isRazorpayLink = input.paymentAction === "RAZORPAY_LINK";
  const isPaidNow = input.paymentAction === "PAID_NOW";

  const advanceAmountPaise = Math.round(combinedRoomTotalPaise * 0.5);
  const advancePaidPaise = isDirectWalkIn || isRazorpayLink
    ? 0
    : isPaidNow
      ? Math.min(
          combinedRoomTotalPaise,
          Math.max(0, input.manualAdvancePaise ?? advanceAmountPaise)
        )
      : input.collectHalfAdvance
        ? advanceAmountPaise
        : 0;
  const bookingStatus = isDirectWalkIn
    ? "CHECKED_IN"
    : isRazorpayLink
      ? "PENDING_PAYMENT"
      : isPaidNow || input.collectHalfAdvance
        ? "CONFIRMED"
        : "PENDING_PAYMENT";
  const finalBalancePaise = Math.max(
    0,
    combinedRoomTotalPaise - advancePaidPaise
  );

  const primaryRoom = rooms[0];
  let resolvedCustomerId: string | null = input.customerId ?? null;
  if (!resolvedCustomerId) {
    const { data: upsertedCustomer } = await dbClient
      .from("customers")
      .upsert(
        {
          homestay_id: primaryRoom.homestay_id,
          full_name: input.guestName,
          phone: input.guestPhone,
          email: input.guestEmail || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "phone" }
      )
      .select("id")
      .maybeSingle();
    resolvedCustomerId = upsertedCustomer?.id ?? null;
  }

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const bookingCode = `SGT-${datePart}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const { data: booking, error: insertError } = await dbClient
    .from("bookings")
    .insert({
      booking_code: bookingCode,
      homestay_id: primaryRoom.homestay_id,
      room_id: primaryRoom.id,
      ...(resolvedCustomerId ? { customer_id: resolvedCustomerId } : {}),
      guest_name: input.guestName,
      guest_phone: input.guestPhone,
      guest_email: input.guestEmail || null,
      check_in_date: input.checkInDate,
      check_out_date: input.checkOutDate,
      adults: input.adults,
      children: input.children,
      extra_mattress_qty: input.extraMattressQty,
      driver_stay_included: input.driverStayIncluded,
      security_deposit_paise: input.securityDepositPaise,
      status: bookingStatus,
      source: input.source,
      room_total_paise: combinedRoomTotalPaise,
      advance_amount_paise: advanceAmountPaise,
      advance_paid_paise: advancePaidPaise,
      final_balance_paise: finalBalancePaise,
      notes: input.notes ?? null,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (insertError) {
    if (insertError.code === "23P01") {
      return NextResponse.json(
        { error: "Room is already booked for the selected dates" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create walk-in booking" },
      { status: 500 }
    );
  }

  // Insert multi-room rows + optional advance payment in parallel
  const [{ error: brError }] = await Promise.all([
    dbClient.from("booking_rooms").insert(
      roomBookingsPayload.map((rb) => ({
        booking_id: booking.id,
        room_id: rb.room_id,
        check_in_date: rb.check_in_date,
        check_out_date: rb.check_out_date,
        nightly_rate_paise: rb.nightly_rate_paise,
        selected_mode: rb.selected_mode,
        status: bookingStatus,
      }))
    ),
    advancePaidPaise > 0
      ? dbClient.from("payments").insert({
          booking_id: booking.id,
          payment_type: "ADVANCE",
          mode: input.manualPaymentMode ?? "UPI_QR",
          status: "CAPTURED",
          base_amount_paise: advancePaidPaise,
          convenience_fee_paise: 0,
          gross_amount_paise: advancePaidPaise,
          verified_at: new Date().toISOString(),
          recorded_by: auth.userId,
          notes: "Collected at walk-in/phone booking desk",
        })
      : Promise.resolve({ error: null }),
  ]);

  if (brError) {
    await dbClient.from("bookings").delete().eq("id", booking.id);
    return NextResponse.json(
      {
        error:
          brError.code === "23P01"
            ? "One of the selected rooms is already booked for these dates"
            : "Failed to lock multi-room reservation",
      },
      { status: brError.code === "23P01" ? 409 : 500 }
    );
  }

  return NextResponse.json({ booking }, { status: 201 });
}
