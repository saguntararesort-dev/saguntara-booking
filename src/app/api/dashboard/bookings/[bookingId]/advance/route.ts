import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";

const manualAdvanceSchema = z.object({
  amountPaise: z.number().int().positive().max(10000000),
  paymentMode: z.enum(["UPI_QR", "CASH", "BANK_TRANSFER"]),
  utrNote: z.string().trim().max(120).optional(),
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
  const parsed = manualAdvanceSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid advance payment payload" },
      { status: 400 }
    );
  }

  const { amountPaise, paymentMode, utrNote } = parsed.data;
  let serviceClient = createServiceClient();

  let { data: booking, error: bookingErr } = await serviceClient
    .from("bookings")
    .select(
      "id, homestay_id, booking_code, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, status"
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (bookingErr) {
    serviceClient = (await createClient()) as unknown as ReturnType<
      typeof createServiceClient
    >;
    const retry = await serviceClient
      .from("bookings")
      .select(
        "id, homestay_id, booking_code, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, status"
      )
      .eq("id", bookingId)
      .maybeSingle();
    booking = retry.data;
    bookingErr = retry.error;
  }

  if (bookingErr) {
    return NextResponse.json({ error: bookingErr.message }, { status: 500 });
  }
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const dbMode = paymentMode === "CASH" ? "CASH" : "UPI_QR";
  const noteText =
    paymentMode === "BANK_TRANSFER"
      ? `Bank Transfer${utrNote ? ` (${utrNote})` : ""}`
      : `${paymentMode}${utrNote ? ` (${utrNote})` : ""}`;

  const { error: payError } = await serviceClient.from("payments").insert({
    booking_id: booking.id,
    payment_type: "ADVANCE",
    mode: dbMode,
    base_amount_paise: amountPaise,
    convenience_fee_paise: 0,
    gross_amount_paise: amountPaise,
    notes: `Manual Advance Collected: ${noteText}`,
    recorded_by: auth.userId,
  });

  if (payError) {
    return NextResponse.json({ error: payError.message }, { status: 500 });
  }

  const newAdvancePaid = (booking.advance_paid_paise ?? 0) + amountPaise;
  const totalFolio =
    booking.room_total_paise +
    booking.food_total_paise +
    (booking.extra_charges_paise ?? 0) -
    booking.discount_paise;
  const newBalance = Math.max(0, totalFolio - newAdvancePaid);

  const nextStatus =
    booking.status === "PENDING_PAYMENT" ? "CONFIRMED" : booking.status;

  const { data: updated } = await serviceClient
    .from("bookings")
    .update({
      status: nextStatus,
      advance_paid_paise: newAdvancePaid,
      final_balance_paise: newBalance,
      lock_expires_at: null,
    })
    .eq("id", booking.id)
    .select("*")
    .single();

  await serviceClient
    .from("booking_rooms")
    .update({ status: nextStatus })
    .eq("booking_id", booking.id);

  await writeAuditLog({
    homestayId: booking.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "MANUAL_ADVANCE_COLLECTED",
    entityType: "booking",
    entityId: booking.id,
    reason: `Collected ${paymentMode} advance (${amountPaise} paise)`,
    metadata: {
      bookingCode: booking.booking_code,
      paymentMode,
      utrNote: utrNote ?? null,
      amountPaise,
    },
  });

  return NextResponse.json({ collected: true, booking: updated });
}
