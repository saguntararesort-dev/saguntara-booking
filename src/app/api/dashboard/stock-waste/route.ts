import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";

const restockSchema = z.object({
  menuItemId: z.string().uuid(),
  addQty: z.number().int().min(1).max(5000),
  notes: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = restockSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid restock payload" },
      { status: 400 }
    );
  }

  const { menuItemId, addQty, notes } = parsed.data;
  const serviceClient = createServiceClient();
  const { data: item } = await serviceClient
    .from("food_menu")
    .select("id, homestay_id, name_en, current_stock")
    .eq("id", menuItemId)
    .maybeSingle();

  if (!item) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const nextStock = (item.current_stock ?? 0) + addQty;
  const { data: updated, error } = await serviceClient
    .from("food_menu")
    .update({ current_stock: nextStock })
    .eq("id", item.id)
    .select("id, name_en, current_stock")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    homestayId: item.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "RESTOCK_RETAIL",
    entityType: "food_menu",
    entityId: item.id,
    reason: notes || `Added +${addQty} stock to ${item.name_en}`,
    metadata: { addQty, nextStock },
  });

  return NextResponse.json({ item: updated });
}
