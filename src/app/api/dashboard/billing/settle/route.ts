import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import { calculateOnlineGrossUp } from "@/services/folio";

const settleSchema = z.object({
  bookingId: z.string().uuid(),
  mode: z.enum(["CASH", "RAZORPAY_ONLINE", "UPI_QR"]),
  baseAmountPaise: z.number().int().positive(),
  notes: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = settleSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid settlement payload" },
      { status: 400 }
    );
  }

  const { bookingId, mode, baseAmountPaise, notes } = parsed.data;
  const serviceClient = createServiceClient();

  const { data: booking } = await serviceClient
    .from("bookings")
    .select(
      "id, room_total_paise, food_total_paise, discount_paise, advance_paid_paise, status"
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const grossUp =
    mode === "RAZORPAY_ONLINE"
      ? calculateOnlineGrossUp(baseAmountPaise)
      : {
          baseAmountPaise,
          convenienceFeePaise: 0,
          grossAmountPaise: baseAmountPaise,
        };

  const { error: payError } = await serviceClient.from("payments").insert({
    booking_id: booking.id,
    payment_type: "BALANCE",
    mode,
    base_amount_paise: grossUp.baseAmountPaise,
    convenience_fee_paise: grossUp.convenienceFeePaise,
    gross_amount_paise: grossUp.grossAmountPaise,
    notes: notes ?? `Checkout settlement (${mode})`,
    recorded_by: auth.userId,
  });

  if (payError) {
    return NextResponse.json(
      { error: "Failed to record payment in ledger" },
      { status: 500 }
    );
  }

  const totalPaid = booking.advance_paid_paise + baseAmountPaise;
  const newBalance = Math.max(
    0,
    booking.room_total_paise +
      booking.food_total_paise -
      booking.discount_paise -
      totalPaid
  );

  const { data: updated } = await serviceClient
    .from("bookings")
    .update({
      advance_paid_paise: totalPaid,
      final_balance_paise: newBalance,
      status: newBalance === 0 ? "CHECKED_OUT" : booking.status,
    })
    .eq("id", booking.id)
    .select("*")
    .single();

  return NextResponse.json({
    settled: true,
    booking: updated,
    payment: grossUp,
  });
}
