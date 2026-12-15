import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { calculateTieredRefund } from "@/services/folio";
import { createRazorpayRefund } from "@/services/razorpay";
import { writeAuditLog } from "@/services/audit";

const cancelSchema = z.object({
  bookingId: z.string().uuid(),
});

export async function POST(request: Request) {
  const rawBody = await request.json().catch(() => null);
  const parsed = cancelSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  const ssrClient = await createClient();
  const {
    data: { user },
  } = await ssrClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serviceClient = createServiceClient();
  const [{ data: profile }, { data: booking }] = await Promise.all([
    serviceClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle(),
    serviceClient
      .from("bookings")
      .select(
        "id, homestay_id, booking_code, guest_id, status, check_in_date, is_peak_season, advance_paid_paise, razorpay_payment_id"
      )
      .eq("id", parsed.data.bookingId)
      .maybeSingle(),
  ]);

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const isStaff = profile?.role === "owner" || profile?.role === "manager";
  if (!isStaff && booking.guest_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (booking.status !== "CONFIRMED") {
    return NextResponse.json(
      { error: "Only CONFIRMED bookings can be cancelled" },
      { status: 400 }
    );
  }

  const refundCalc = calculateTieredRefund({
    advancePaidPaise: booking.advance_paid_paise,
    checkInDate: booking.check_in_date,
    isPeakSeason: booking.is_peak_season,
  });

  let refundId: string | null = null;
  let refundStatus: "NONE" | "PENDING" = "NONE";

  if (refundCalc.refundAmountPaise > 0 && booking.razorpay_payment_id) {
    const rzpRefund = await createRazorpayRefund({
      paymentId: booking.razorpay_payment_id,
      amountPaise: refundCalc.refundAmountPaise,
      notes: { tier: refundCalc.tier, bookingId: booking.id },
    });
    refundId = rzpRefund.id;
    refundStatus = "PENDING";

    await serviceClient.from("refunds").insert({
      booking_id: booking.id,
      razorpay_refund_id: refundId,
      amount_paise: refundCalc.refundAmountPaise,
      status: "PENDING",
      reason: refundCalc.reason,
      initiated_by: user.id,
    });
  }

  await serviceClient
    .from("bookings")
    .update({
      status: "CANCELLED",
      refund_amount_paise: refundCalc.refundAmountPaise,
      refund_status: refundStatus,
      razorpay_refund_id: refundId,
    })
    .eq("id", booking.id);

  await serviceClient
    .from("booking_rooms")
    .update({ status: "CANCELLED" })
    .eq("booking_id", booking.id);

  await writeAuditLog({
    homestayId: booking.homestay_id,
    actorId: user.id,
    actorRole: profile?.role ?? "guest",
    action: "CANCEL_BOOKING",
    entityType: "booking",
    entityId: booking.id,
    reason: refundCalc.reason,
    metadata: {
      bookingCode: booking.booking_code,
      tier: refundCalc.tier,
      refundAmountPaise: refundCalc.refundAmountPaise,
    },
  });

  return NextResponse.json({
    cancelled: true,
    tier: refundCalc.tier,
    refundAmountPaise: refundCalc.refundAmountPaise,
    refundStatus,
    reason: refundCalc.reason,
  });
}
