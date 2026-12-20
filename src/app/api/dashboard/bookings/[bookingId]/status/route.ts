import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";

const statusTransitionSchema = z.object({
  action: z.enum(["CONFIRM_WITHOUT_ADVANCE", "CONVERT_DIRECT_CHECKIN", "CHECK_OUT"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  const rawBody = await request.json().catch(() => null);
  const parsed = statusTransitionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid status action" },
      { status: 400 }
    );
  }

  let dbClient = createServiceClient();
  let { data: booking, error: bookingErr } = await dbClient
    .from("bookings")
    .select("id, homestay_id, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (bookingErr) {
    dbClient = (await createClient()) as unknown as ReturnType<
      typeof createServiceClient
    >;
    const retry = await dbClient
      .from("bookings")
      .select("id, homestay_id, status")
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

  const nextStatus =
    parsed.data.action === "CONFIRM_WITHOUT_ADVANCE"
      ? "CONFIRMED"
      : parsed.data.action === "CONVERT_DIRECT_CHECKIN"
        ? "CHECKED_IN"
        : "CHECKED_OUT";

  const { error: updateErr } = await dbClient
    .from("bookings")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", bookingId);

  if (updateErr) {
    return NextResponse.json(
      { error: updateErr.message ?? "Failed to update booking status" },
      { status: 500 }
    );
  }

  await dbClient
    .from("booking_rooms")
    .update({ status: nextStatus })
    .eq("booking_id", bookingId);

  await writeAuditLog({
    homestayId: booking.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: parsed.data.action,
    entityType: "BOOKING",
    entityId: bookingId,
    reason: `Status changed from ${booking.status} to ${nextStatus}`,
  });

  return NextResponse.json({ status: nextStatus });
}
