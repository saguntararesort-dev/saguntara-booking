import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  createMenuItemSchema,
  deleteLockSchema,
  toggleMenuItemSchema,
} from "@/lib/validations/settings";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";
import type { Database } from "@/types/database";

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const checkLinkedId = searchParams.get("checkLinkedId");
  if (!checkLinkedId) {
    return NextResponse.json({ error: "checkLinkedId is required" }, { status: 400 });
  }

  const serviceClient = createServiceClient();
  const { count } = await serviceClient
    .from("food_orders")
    .select("id", { count: "exact", head: true })
    .eq("menu_item_id", checkLinkedId);

  const linkedCount = count ?? 0;
  return NextResponse.json({ linked: linkedCount > 0, linkedCount });
}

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
      pieces_or_portion: d.piecesOrPortion || null,
      purchase_price_paise: d.purchasePricePaise,
      current_stock: d.currentStock,
      low_stock_limit: d.lowStockLimit,
      supplier_name: d.supplierName ?? null,
      barcode: d.barcode || null,
      item_code: d.itemCode || null,
      is_price_editable: d.isPriceEditable,
      manual_price_on_bill: d.manualPriceOnBill || d.pricePaise === 0,
      search_keywords: d.searchKeywords || null,
      sub_category: d.subCategory || null,
      prep_time_mins: d.prepTimeMins ?? 0,
      image_url: d.imageUrl || null,
      show_on_booking_site: d.showOnBookingPage ?? d.showOnBookingSite,
      show_on_booking_page: d.showOnBookingPage ?? d.showOnBookingSite,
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

  const d = parsed.data;
  const updates: Database["public"]["Tables"]["food_menu"]["Update"] = {};
  if (typeof d.isAvailable === "boolean") updates.is_available = d.isAvailable;
  if (typeof d.showOnBookingPage === "boolean") {
    updates.show_on_booking_page = d.showOnBookingPage;
    updates.show_on_booking_site = d.showOnBookingPage;
  } else if (typeof d.showOnBookingSite === "boolean") {
    updates.show_on_booking_site = d.showOnBookingSite;
    updates.show_on_booking_page = d.showOnBookingSite;
  }
  if (d.imageUrl !== undefined) updates.image_url = d.imageUrl || null;
  if (d.itemCode !== undefined) updates.item_code = d.itemCode || null;
  if (d.nameEn !== undefined) updates.name_en = d.nameEn;
  if (d.category !== undefined) updates.category = d.category;
  if (d.itemType !== undefined) updates.item_type = d.itemType;
  if (d.cuisineType !== undefined) updates.cuisine_type = d.cuisineType;
  if (d.subCategory !== undefined) updates.sub_category = d.subCategory || null;
  if (d.unit !== undefined) updates.unit = d.unit;
  if (d.piecesOrPortion !== undefined) updates.pieces_or_portion = d.piecesOrPortion || null;
  if (d.pricePaise !== undefined) updates.price_paise = d.pricePaise;
  if (typeof d.manualPriceOnBill === "boolean") {
    updates.manual_price_on_bill = d.manualPriceOnBill;
  }
  if (typeof d.isPriceEditable === "boolean") {
    updates.is_price_editable = d.isPriceEditable;
  }
  if (d.purchasePricePaise !== undefined) {
    updates.purchase_price_paise = d.purchasePricePaise;
  }
  if (d.currentStock !== undefined) updates.current_stock = d.currentStock;
  if (d.lowStockLimit !== undefined) updates.low_stock_limit = d.lowStockLimit;
  if (d.supplierName !== undefined) updates.supplier_name = d.supplierName;
  if (d.barcode !== undefined) updates.barcode = d.barcode;
  if (d.searchKeywords !== undefined) updates.search_keywords = d.searchKeywords;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("food_menu")
    .update(updates)
    .eq("id", d.menuItemId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ menuItem: data });
}

export async function DELETE(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = deleteLockSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Delete confirmation and reason (5+ chars) required" },
      { status: 400 }
    );
  }

  const { id, confirmPhrase, reason, mode } = parsed.data;
  const serviceClient = createServiceClient();
  const { data: item } = await serviceClient
    .from("food_menu")
    .select("id, homestay_id, name_en, item_type")
    .eq("id", id)
    .maybeSingle();

  if (!item) {
    return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  }

  const phraseOk =
    confirmPhrase.toUpperCase() === "DELETE" ||
    confirmPhrase.toLowerCase() === item.name_en.toLowerCase();
  if (!phraseOk) {
    return NextResponse.json(
      { error: "Confirmation phrase mismatch" },
      { status: 400 }
    );
  }

  const { count } = await serviceClient
    .from("food_orders")
    .select("id", { count: "exact", head: true })
    .eq("menu_item_id", id);
  const linkedCount = count ?? 0;

  if (linkedCount > 0 && mode !== "ARCHIVE") {
    return NextResponse.json(
      {
        error:
          "This item is linked to existing bills or orders. Hard delete is blocked—please Mark Inactive / Archive instead.",
        linked: true,
        linkedCount,
      },
      { status: 409 }
    );
  }

  if (linkedCount === 0 && mode !== "ARCHIVE") {
    const { error } = await serviceClient.from("food_menu").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  } else {
    const { error } = await serviceClient
      .from("food_menu")
      .update({
        is_available: false,
        show_on_booking_site: false,
        is_archived: true,
        deleted_at: new Date().toISOString(),
        deleted_by: auth.userId,
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  await writeAuditLog({
    homestayId: item.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "ARCHIVE_MENU_ITEM",
    entityType: "food_menu",
    entityId: item.id,
    reason,
    metadata: { name: item.name_en, itemType: item.item_type },
  });

  return NextResponse.json({ archived: true, id: item.id });
}
