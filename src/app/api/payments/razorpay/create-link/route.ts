import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import { calculateRoomPricing } from "@/services/pricing";
import { createRazorpayPaymentLink } from "@/services/razorpay";

const createLinkSchema = z.object({
  bookingId: z.string().uuid("Invalid booking ID"),
});

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createLinkSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid bookingId is required" },
      { status: 400 }
    );
  }

  const serviceClient = createServiceClient();
  const { data: booking } = await serviceClient
    .from("bookings")
    .select(
      "id, booking_code, homestay_id, room_id, guest_name, guest_phone, check_in_date, check_out_date, adults, extra_mattress_qty, room_total_paise, advance_paid_paise"
    )
    .eq("id", parsed.data.bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Recompute room total strictly on the server from DB rooms & seasonal pricing
  const { data: bookingRooms } = await serviceClient
    .from("booking_rooms")
    .select("room_id, selected_mode")
    .eq("booking_id", booking.id);

  const roomIds =
    bookingRooms && bookingRooms.length > 0
      ? bookingRooms.map((br) => br.room_id)
      : [booking.room_id];

  const [{ data: rooms }, { data: seasonalRates }] = await Promise.all([
    serviceClient.from("rooms").select("*").in("id", roomIds),
    serviceClient
      .from("seasonal_pricing")
      .select("room_id, start_date, end_date, nightly_rate_paise")
      .in("room_id", roomIds)
      .lte("start_date", booking.check_out_date)
      .gte("end_date", booking.check_in_date),
  ]);

  let computedRoomTotalPaise = 0;
  let nights = 1;
  if (rooms && rooms.length > 0) {
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      const brMode = bookingRooms?.find((br) => br.room_id === r.id)?.selected_mode;
      const effectiveMode =
        brMode === "NON_AC" && r.allow_ac_switch && r.non_ac_rate_paise
          ? "NON_AC"
          : r.category;
      const effectiveBaseRate =
        effectiveMode === "NON_AC" && r.non_ac_rate_paise
          ? r.non_ac_rate_paise
          : r.base_rate_paise;
      const pricing = calculateRoomPricing({
        baseRatePaise: effectiveBaseRate,
        weekendRatePaise:
          effectiveMode === "NON_AC" ? null : r.weekend_rate_paise,
        extraAdultRatePaise: r.extra_adult_rate_paise,
        adults: i === 0 ? booking.adults : 1,
        checkInDate: booking.check_in_date,
        checkOutDate: booking.check_out_date,
        seasonalRates: (seasonalRates ?? []).filter((s) => s.room_id === r.id),
        discountEnabled: r.discount_enabled,
        discountPercent: r.discount_percent,
      });
      nights = pricing.nights;
      computedRoomTotalPaise += pricing.roomTotalPaise;
    }
    computedRoomTotalPaise += (booking.extra_mattress_qty ?? 0) * 50000 * nights;
  } else {
    computedRoomTotalPaise = booking.room_total_paise;
  }

  const exactHalfAdvancePaise = Math.max(
    100,
    Math.round(computedRoomTotalPaise * 0.5)
  );

  try {
    const link = await createRazorpayPaymentLink({
      amountPaise: exactHalfAdvancePaise,
      description: `50% Advance for Saguntara Homestay (${booking.booking_code})`,
      customerName: booking.guest_name,
      customerPhone: booking.guest_phone,
      referenceId: booking.booking_code,
      notes: {
        booking_id: booking.id,
        booking_code: booking.booking_code,
      },
    });

    await serviceClient.from("payments").insert({
      booking_id: booking.id,
      payment_type: "ADVANCE",
      mode: "RAZORPAY_ONLINE",
      status: "CREATED",
      base_amount_paise: exactHalfAdvancePaise,
      convenience_fee_paise: 0,
      gross_amount_paise: exactHalfAdvancePaise,
      razorpay_payment_link_id: link.id,
      recorded_by: auth.userId,
      notes: "Razorpay 50% advance payment link created",
    });

    return NextResponse.json({
      shortUrl: link.shortUrl,
      paymentLinkId: link.id,
      amountPaise: exactHalfAdvancePaise,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Failed to create Razorpay payment link";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
