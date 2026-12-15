import { createServiceClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export async function writeAuditLog(params: {
  homestayId?: string | null;
  actorId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const serviceClient = createServiceClient();
    await serviceClient.from("audit_logs").insert({
      homestay_id: params.homestayId ?? null,
      actor_id: params.actorId,
      actor_role: params.actorRole,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId,
      reason: params.reason,
      metadata: (params.metadata ?? {}) as unknown as Json,
    });
  } catch {
    // Non-blocking fallback if audit_logs migration is pending
  }
}
