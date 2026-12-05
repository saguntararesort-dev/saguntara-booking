import { NextResponse } from "next/server";
import crypto from "crypto";
import { createOrderSchema } from "@/lib/validations/booking";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { calculateRoomPricing } from "@/services/pricing";
import {
  calculateOnlineGrossUp,
  isPeakSeasonStay,
  POLICY_VERSION,
} from "@/services/folio";
import { createRazorpayAdvanceOrder } from "@/services/razorpay";

function generateBookingCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SGT-${datePart}-${randPart}`;
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createOrderSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid booking request",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const serviceClient = createServiceClient();

    // 1. Idempotency check
    const { data: existingBooking } = await serviceClient
      .from("bookings")
      .select(
        "id, booking_code, razorpay_order_id, advance_amount_paise, room_total_paise, lock_expires_at, status"
      )
      .eq("idempotency_key", input.idempotencyKey)
      .maybeSingle();

    if (existingBooking && existingBooking.razorpay_order_id) {
      return NextResponse.json(
        {
          bookingId: existingBooking.id,
          bookingCode: existingBooking.booking_code,
          razorpayOrderId: existingBooking.razorpay_order_id,
          razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
          advanceAmountPaise: existingBooking.advance_amount_paise,
          roomTotalPaise: existingBooking.room_total_paise,
          lockExpiresAt: existingBooking.lock_expires_at,
          idempotent: true,
        },
        { status: 200 }
      );
    }

    // 2. Fetch room details and validate capacity
    const { data: room, error: roomError } = await serviceClient
      .from("rooms")
      .select("*")
      .eq("id", input.roomId)
      .eq("is_active", true)
      .maybeSingle();

    if (roomError || !room) {
      return NextResponse.json(
        { error: "Selected room not found or inactive" },
        { status: 404 }
      );
    }

    if (input.adults > room.max_adults || input.children > room.max_children) {
      return NextResponse.json(
        {
          error: `Room capacity exceeded (max ${room.max_adults} adults, ${room.max_children} children)`,
        },
        { status: 400 }
      );
    }

    // 3. Check availability (confirmed, checked-in, or active 15-min soft lock)
    const nowIso = new Date().toISOString();
    const { data: overlapping, error: availError } = await serviceClient
      .from("bookings")
      .select("id, status, lock_expires_at")
      .eq("room_id", input.roomId)
      .lt("check_in_date", input.checkOutDate)
      .gt("check_out_date", input.checkInDate)
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"]);

    if (availError) {
      return NextResponse.json(
        { error: "Failed to verify room availability" },
        { status: 500 }
      );
    }

    const hasConflict = (overlapping ?? []).some((b) => {
      if (b.status === "CONFIRMED" || b.status === "CHECKED_IN") return true;
      if (b.status === "PENDING_PAYMENT" && b.lock_expires_at) {
        return b.lock_expires_at > nowIso;
      }
      return false;
    });

    if (hasConflict) {
      return NextResponse.json(
        {
          error:
            "This room is currently reserved or soft-locked for the selected dates.",
        },
        { status: 409 }
      );
    }

    // 4. Fetch seasonal rates & compute authoritative server-side pricing
    const { data: seasonalRates } = await serviceClient
      .from("seasonal_pricing")
      .select("start_date, end_date, nightly_rate_paise")
      .eq("room_id", input.roomId)
      .lte("start_date", input.checkOutDate)
      .gte("end_date", input.checkInDate);

    const effectiveBaseRate =
      input.selectedMode === "NON_AC" &&
      room.allow_ac_switch &&
      room.non_ac_rate_paise
        ? room.non_ac_rate_paise
        : room.base_rate_paise;

    const pricing = calculateRoomPricing({
      baseRatePaise: effectiveBaseRate,
      weekendRatePaise:
        input.selectedMode === "NON_AC" && room.allow_ac_switch
          ? null
          : room.weekend_rate_paise,
      extraAdultRatePaise: room.extra_adult_rate_paise,
      adults: input.adults,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      seasonalRates: seasonalRates ?? [],
      discountEnabled: room.discount_enabled,
      discountPercent: room.discount_percent,
    });

    const bookingCode = generateBookingCode();
    const lockExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const isPeak = isPeakSeasonStay(input.checkInDate, input.checkOutDate);
    const grossUp = calculateOnlineGrossUp(pricing.advanceAmountPaise);
    const guestIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const userAgent = request.headers.get("user-agent") ?? null;

    // 5. Create Razorpay 50% advance order (grossed-up so net settlement equals exact 50% advance)
    const razorpayOrder = await createRazorpayAdvanceOrder({
      amountPaise: grossUp.grossAmountPaise,
      receipt: bookingCode,
      notes: {
        bookingCode,
        roomId: room.id,
        preferredLanguage: input.preferredLanguage,
        policyVersion: POLICY_VERSION,
      },
    });

    // Optional logged-in guest ID
    const ssrClient = await createClient();
    const {
      data: { user },
    } = await ssrClient.auth.getUser();

    // 6. Insert soft-locked PENDING_PAYMENT booking with immutable Clickwrap snapshot
    const { data: booking, error: insertError } = await serviceClient
      .from("bookings")
      .insert({
        booking_code: bookingCode,
        homestay_id: room.homestay_id,
        room_id: room.id,
        guest_id: user?.id ?? null,
        guest_name: input.guestName,
        guest_phone: input.guestPhone,
        guest_email: input.guestEmail || null,
        check_in_date: input.checkInDate,
        check_out_date: input.checkOutDate,
        adults: input.adults,
        children: input.children,
        status: "PENDING_PAYMENT",
        source: "ONLINE",
        room_total_paise: pricing.roomTotalPaise,
        advance_amount_paise: pricing.advanceAmountPaise,
        convenience_fee_paise: grossUp.convenienceFeePaise,
        final_balance_paise: pricing.roomTotalPaise,
        idempotency_key: input.idempotencyKey,
        razorpay_order_id: razorpayOrder.id,
        lock_expires_at: lockExpiresAt,
        policy_version: POLICY_VERSION,
        is_peak_season: isPeak,
        policy_accepted_at: new Date().toISOString(),
        guest_ip_address: guestIp,
        user_agent: userAgent,
        notes: input.notes
          ? `[lang:${input.preferredLanguage}] ${input.notes}`
          : `[lang:${input.preferredLanguage}]`,
      })
      .select("id, booking_code, lock_expires_at")
      .single();

    if (insertError || !booking) {
      return NextResponse.json(
        { error: "Unable to create booking reservation" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        bookingId: booking.id,
        bookingCode: booking.booking_code,
        razorpayOrderId: razorpayOrder.id,
        razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
        advanceAmountPaise: pricing.advanceAmountPaise,
        convenienceFeePaise: grossUp.convenienceFeePaise,
        totalPayableOnlinePaise: grossUp.grossAmountPaise,
        roomTotalPaise: pricing.roomTotalPaise,
        isPeakSeason: isPeak,
        nights: pricing.nights,
        lockExpiresAt: booking.lock_expires_at,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[create-order]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
