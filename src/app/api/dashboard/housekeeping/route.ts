import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";

const housekeepingSchema = z.object({
  roomId: z.string().uuid(),
  status: z.enum(["CLEAN", "DIRTY", "INSPECTING"]),
});

export async function PATCH(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = housekeepingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid housekeeping payload" },
      { status: 400 }
    );
  }

  const { roomId, status } = parsed.data;
  const serviceClient = createServiceClient();
  const { data: room, error } = await serviceClient
    .from("rooms")
    .update({ housekeeping_status: status })
    .eq("id", roomId)
    .select("id, homestay_id, room_number, housekeeping_status")
    .single();

  if (error || !room) {
    return NextResponse.json(
      { error: error?.message ?? "Room not found" },
      { status: 404 }
    );
  }

  await writeAuditLog({
    homestayId: room.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "UPDATE_HOUSEKEEPING",
    entityType: "room",
    entityId: room.id,
    reason: `Room #${room.room_number} marked ${status}`,
    metadata: { status },
  });

  return NextResponse.json({ room });
}
