import { NextResponse } from "next/server";
import crypto from "crypto";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { walkInBookingSchema } from "@/lib/validations/dashboard";
import { createServiceClient } from "@/lib/supabase/server";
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
  const serviceClient = createServiceClient();

  const { data: room } = await serviceClient
    .from("rooms")
    .select("*")
    .eq("id", input.roomId)
    .eq("is_active", true)
    .maybeSingle();

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (input.adults > room.max_adults || input.children > room.max_children) {
    return NextResponse.json(
      { error: "Room occupancy limit exceeded" },
      { status: 400 }
    );
  }

  const { data: seasonalRates } = await serviceClient
    .from("seasonal_pricing")
    .select("start_date, end_date, nightly_rate_paise")
    .eq("room_id", input.roomId)
    .lte("start_date", input.checkOutDate)
    .gte("end_date", input.checkInDate);

  const pricing = calculateRoomPricing({
    baseRatePaise: room.base_rate_paise,
    weekendRatePaise: room.weekend_rate_paise,
    extraAdultRatePaise: room.extra_adult_rate_paise,
    adults: input.adults,
    checkInDate: input.checkInDate,
    checkOutDate: input.checkOutDate,
    seasonalRates: seasonalRates ?? [],
    discountEnabled: room.discount_enabled,
    discountPercent: room.discount_percent,
  });

  const advancePaidPaise = input.collectHalfAdvance
    ? pricing.advanceAmountPaise
    : 0;
  const finalBalancePaise = Math.max(
    0,
    pricing.roomTotalPaise - advancePaidPaise
  );

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const bookingCode = `SGT-${datePart}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const { data: booking, error: insertError } = await serviceClient
    .from("bookings")
    .insert({
      booking_code: bookingCode,
      homestay_id: room.homestay_id,
      room_id: room.id,
      guest_name: input.guestName,
      guest_phone: input.guestPhone,
      guest_email: input.guestEmail || null,
      check_in_date: input.checkInDate,
      check_out_date: input.checkOutDate,
      adults: input.adults,
      children: input.children,
      status: "CONFIRMED",
      source: input.source,
      room_total_paise: pricing.roomTotalPaise,
      advance_amount_paise: pricing.advanceAmountPaise,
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

  return NextResponse.json({ booking }, { status: 201 });
}
