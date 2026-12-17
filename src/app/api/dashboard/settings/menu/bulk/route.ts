import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";

const bulkItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  itemType: z.enum(["IN_HOUSE", "RETAIL"]),
  category: z.enum(["FISH", "CHICKEN", "VEG", "MALVANI_NASHTA"]),
  pricePaise: z.number().int().min(0).max(10000000),
  unit: z.enum(["PLATE", "BOTTLE", "CAN", "PIECE", "PACK", "KG", "LITER"]),
  searchKeywords: z.string().trim().max(200).optional().default(""),
});

const bulkPayloadSchema = z.object({
  homestayId: z.string().uuid(),
  items: z.array(bulkItemSchema).min(1).max(250),
});

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = bulkPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bulk import payload" },
      { status: 400 }
    );
  }

  const { homestayId, items } = parsed.data;
  const serviceClient = createServiceClient();

  const { data, error } = await serviceClient
    .from("food_menu")
    .insert(
      items.map((item) => ({
        homestay_id: homestayId,
        name_en: item.name,
        name_hi: item.name,
        name_mr: item.name,
        category: item.category,
        item_type: item.itemType,
        price_paise: item.pricePaise,
        unit: item.unit,
        search_keywords: item.searchKeywords || null,
        is_available: true,
        show_on_booking_site: item.itemType === "IN_HOUSE",
      }))
    )
    .select("id, name_en");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    homestayId,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "BULK_IMPORT_MENU",
    entityType: "food_menu",
    entityId: homestayId,
    reason: `Bulk imported ${(data ?? []).length} products`,
    metadata: { count: (data ?? []).length },
  });

  return NextResponse.json(
    { imported: (data ?? []).length, items: data ?? [] },
    { status: 201 }
  );
}
