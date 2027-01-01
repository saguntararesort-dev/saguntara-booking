import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { editBookingSchema } from "@/lib/validations/dashboard";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { calculateRoomPricing } from "@/services/pricing";
import { writeAuditLog } from "@/services/audit";

export async function PATCH(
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
  const parsed = editBookingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid booking update payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const targetRoomIds = Array.from(new Set(input.roomIds));

  let dbClient = createServiceClient();
  let { data: existing, error: existingErr } = await dbClient
    .from("bookings")
    .select(
      "id, homestay_id, booking_code, room_id, guest_name, guest_phone, check_in_date, check_out_date, adults, extra_mattress_qty, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, status, bill_status"
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (existingErr) {
    dbClient = await createClient();
    const retry = await dbClient
      .from("bookings")
      .select(
        "id, homestay_id, booking_code, room_id, guest_name, guest_phone, check_in_date, check_out_date, adults, extra_mattress_qty, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, status, bill_status"
      )
      .eq("id", bookingId)
      .maybeSingle();
    existing = retry.data;
    existingErr = retry.error;
  }

  if (existingErr || !existing) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const roomsOrDatesOrAdvanceChanged =
    existing.check_in_date !== input.checkInDate ||
    existing.check_out_date !== input.checkOutDate ||
    existing.advance_paid_paise !== input.advancePaidPaise ||
    !targetRoomIds.includes(existing.room_id);

  if (
    existing.bill_status === "FINALIZED" &&
    roomsOrDatesOrAdvanceChanged &&
    auth.role !== "owner"
  ) {
    return NextResponse.json(
      { error: "Only the owner can edit rooms, dates, or advance on a finalized bill" },
      { status: 403 }
    );
  }

  const [
    { data: rooms, error: roomsErr },
    { data: seasonalRates },
    { data: conflictingBookingRooms },
    { data: conflictingOta },
  ] = await Promise.all([
    dbClient
      .from("rooms")
      .select("*")
      .in("id", targetRoomIds)
      .eq("is_active", true),
    dbClient
      .from("seasonal_pricing")
      .select("room_id, start_date, end_date, nightly_rate_paise")
      .in("room_id", targetRoomIds)
      .lte("start_date", input.checkOutDate)
      .gte("end_date", input.checkInDate),
    dbClient
      .from("booking_rooms")
      .select("room_id")
      .in("room_id", targetRoomIds)
      .neq("booking_id", bookingId)
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"])
      .lt("check_in_date", input.checkOutDate)
      .gt("check_out_date", input.checkInDate),
    dbClient
      .from("external_calendar_blocks")
      .select("room_id")
      .in("room_id", targetRoomIds)
      .lt("start_date", input.checkOutDate)
      .gt("end_date", input.checkInDate),
  ]);

  if (roomsErr || !rooms || rooms.length !== targetRoomIds.length) {
    return NextResponse.json(
      { error: "One or more selected rooms not found or inactive" },
      { status: 404 }
    );
  }

  if (
    (conflictingBookingRooms && conflictingBookingRooms.length > 0) ||
    (conflictingOta && conflictingOta.length > 0)
  ) {
    return NextResponse.json(
      { error: "One or more selected rooms are already booked for these dates" },
      { status: 409 }
    );
  }

  let newRoomTotalPaise = 0;
  let nights = 1;
  const roomRowsPayload: Array<{
    room_id: string;
    nightly_rate_paise: number;
    selected_mode: "AC" | "NON_AC";
  }> = [];

  for (let idx = 0; idx < rooms.length; idx++) {
    const r = rooms[idx];
    const effectiveMode: "AC" | "NON_AC" =
      input.roomModes?.[r.id] ?? r.category;
    const effectiveBaseRate =
      effectiveMode === "NON_AC" && r.non_ac_rate_paise && r.non_ac_rate_paise > 0
        ? r.non_ac_rate_paise
        : r.base_rate_paise;
    const roomSeasons = (seasonalRates ?? []).filter((s) => s.room_id === r.id);
    const pricing = calculateRoomPricing({
      baseRatePaise: effectiveBaseRate,
      weekendRatePaise:
        effectiveMode === "NON_AC" ? null : r.weekend_rate_paise,
      extraAdultRatePaise: r.extra_adult_rate_paise,
      adults: idx === 0 ? existing.adults : 1,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      seasonalRates: effectiveMode === "NON_AC" ? [] : roomSeasons,
      discountEnabled: r.discount_enabled,
      discountPercent: r.discount_percent,
    });
    nights = pricing.nights;
    newRoomTotalPaise += pricing.roomTotalPaise;
    roomRowsPayload.push({
      room_id: r.id,
      nightly_rate_paise: Math.round(pricing.roomTotalPaise / pricing.nights),
      selected_mode: effectiveMode,
    });
  }

  const extraMattressPaise = (existing.extra_mattress_qty ?? 0) * 50000 * nights;
  newRoomTotalPaise += extraMattressPaise;

  const totalFolioPaise =
    newRoomTotalPaise +
    existing.food_total_paise +
    (existing.extra_charges_paise ?? 0) -
    existing.discount_paise;
  const newBalancePaise = Math.max(0, totalFolioPaise - input.advancePaidPaise);
  const nextStatus =
    existing.status === "PENDING_PAYMENT" && input.advancePaidPaise > 0
      ? "CONFIRMED"
      : existing.status;

  const primaryRoom = rooms[0];
  const { data: updated, error: updateErr } = await dbClient
    .from("bookings")
    .update({
      guest_name: input.guestName,
      guest_phone: input.guestPhone,
      check_in_date: input.checkInDate,
      check_out_date: input.checkOutDate,
      room_id: primaryRoom.id,
      room_total_paise: newRoomTotalPaise,
      advance_paid_paise: input.advancePaidPaise,
      final_balance_paise: newBalancePaise,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookingId)
    .select("*")
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      {
        error:
          updateErr?.code === "23P01"
            ? "Room is already booked for the selected dates"
            : updateErr?.message ?? "Failed to update booking",
      },
      { status: updateErr?.code === "23P01" ? 409 : 500 }
    );
  }

  // Replace booking_rooms rows
  await dbClient.from("booking_rooms").delete().eq("booking_id", bookingId);
  const { error: brInsertErr } = await dbClient.from("booking_rooms").insert(
    roomRowsPayload.map((rb) => ({
      booking_id: bookingId,
      room_id: rb.room_id,
      check_in_date: input.checkInDate,
      check_out_date: input.checkOutDate,
      nightly_rate_paise: rb.nightly_rate_paise,
      selected_mode: rb.selected_mode,
      status: nextStatus,
    }))
  );

  if (brInsertErr) {
    return NextResponse.json(
      {
        error:
          brInsertErr.code === "23P01"
            ? "One of the selected rooms is already booked for these dates"
            : "Failed to update assigned rooms",
      },
      { status: brInsertErr.code === "23P01" ? 409 : 500 }
    );
  }

  const advanceDelta = input.advancePaidPaise - existing.advance_paid_paise;
  await Promise.all([
    advanceDelta !== 0
      ? dbClient.from("payments").insert({
          booking_id: bookingId,
          payment_type: "ADVANCE",
          mode: "UPI_QR",
          status: "CAPTURED",
          base_amount_paise: advanceDelta,
          convenience_fee_paise: 0,
          gross_amount_paise: advanceDelta,
          verified_at: new Date().toISOString(),
          recorded_by: auth.userId,
          notes: `Advance adjusted via Booking Edit (${existing.advance_paid_paise} -> ${input.advancePaidPaise})${input.editReason ? `: ${input.editReason}` : ""}`,
        })
      : Promise.resolve({ error: null }),
    writeAuditLog({
      homestayId: existing.homestay_id,
      actorId: auth.userId,
      actorRole: auth.role,
      action: "BOOKING_EDITED",
      entityType: "booking",
      entityId: bookingId,
      reason: input.editReason || "Booking details updated from Operations",
      metadata: {
        before: {
          guest_name: existing.guest_name,
          guest_phone: existing.guest_phone,
          room_id: existing.room_id,
          check_in_date: existing.check_in_date,
          check_out_date: existing.check_out_date,
          advance_paid_paise: existing.advance_paid_paise,
        },
        after: {
          guest_name: input.guestName,
          guest_phone: input.guestPhone,
          room_ids: targetRoomIds,
          check_in_date: input.checkInDate,
          check_out_date: input.checkOutDate,
          advance_paid_paise: input.advancePaidPaise,
          final_balance_paise: newBalancePaise,
        },
      },
    }),
  ]);

  return NextResponse.json({
    booking: updated,
    roomName: primaryRoom.name,
    roomNumber: rooms.map((r) => r.room_number).join(", "),
  });
}
