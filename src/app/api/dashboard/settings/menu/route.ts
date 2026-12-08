import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  createMenuItemSchema,
  toggleMenuItemSchema,
} from "@/lib/validations/settings";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createMenuItemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid menu item payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("food_menu")
    .insert({
      homestay_id: d.homestayId,
      name_en: d.nameEn,
      name_hi: d.nameHi,
      name_mr: d.nameMr,
      description_en: d.descriptionEn ?? null,
      category: d.category,
      price_paise: d.pricePaise,
      item_type: d.itemType,
      cuisine_type: d.cuisineType ?? null,
      meal_slot: d.mealSlot ?? null,
      unit: d.unit,
      purchase_price_paise: d.purchasePricePaise,
      current_stock: d.currentStock,
      low_stock_limit: d.lowStockLimit,
      supplier_name: d.supplierName ?? null,
      barcode: d.barcode || null,
      search_keywords: d.searchKeywords || null,
      sub_category: d.subCategory || null,
      prep_time_mins: d.prepTimeMins ?? 0,
      image_url: d.imageUrl || null,
      show_on_booking_site: d.showOnBookingSite,
      is_available: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ menuItem: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = toggleMenuItemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid menu update payload" },
      { status: 400 }
    );
  }

  const updates: Database["public"]["Tables"]["food_menu"]["Update"] = {};
  if (typeof parsed.data.isAvailable === "boolean") {
    updates.is_available = parsed.data.isAvailable;
  }
  if (typeof parsed.data.showOnBookingSite === "boolean") {
    updates.show_on_booking_site = parsed.data.showOnBookingSite;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("food_menu")
    .update(updates)
    .eq("id", parsed.data.menuItemId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ menuItem: data });
}
