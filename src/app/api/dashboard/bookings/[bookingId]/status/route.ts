import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";

const statusTransitionSchema = z.object({
  action: z.enum(["CONVERT_DIRECT_CHECKIN", "CHECK_OUT"]),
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

  const serviceClient = createServiceClient();
  const { data: booking } = await serviceClient
    .from("bookings")
    .select("id, homestay_id, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const nextStatus =
    parsed.data.action === "CONVERT_DIRECT_CHECKIN"
      ? "CHECKED_IN"
      : "CHECKED_OUT";

  const { error: updateErr } = await serviceClient
    .from("bookings")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", bookingId);

  if (updateErr) {
    return NextResponse.json(
      { error: "Failed to update booking status" },
      { status: 500 }
    );
  }

  await serviceClient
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
