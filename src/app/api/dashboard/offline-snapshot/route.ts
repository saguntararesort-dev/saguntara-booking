import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const serviceClient = createServiceClient();

  const [{ data: bookings }, { data: menu }, { data: allOrders }] =
    await Promise.all([
      serviceClient
        .from("bookings")
        .select(
          "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, source, room_id, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, updated_at, rooms(room_number, name)"
        )
        .order("check_in_date", { ascending: false })
        .limit(50),
      serviceClient
        .from("food_menu")
        .select(
          "id, name_en, name_hi, name_mr, category, item_type, unit, price_paise, current_stock, low_stock_limit, barcode, item_code, is_price_editable, search_keywords, image_url, is_available, show_on_booking_site"
        )
        .eq("is_available", true)
        .order("name_en", { ascending: true }),
      serviceClient
        .from("food_orders")
        .select("menu_item_id, quantity")
        .not("menu_item_id", "is", null),
    ]);

  const salesCounts: Record<string, number> = {};
  for (const row of allOrders ?? []) {
    if (!row.menu_item_id) continue;
    salesCounts[row.menu_item_id] =
      (salesCounts[row.menu_item_id] ?? 0) + (row.quantity ?? 1);
  }

  return NextResponse.json({
    bookings: (bookings ?? []).map((b) => {
      const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
      return {
        id: b.id,
        booking_code: b.booking_code,
        guest_name: b.guest_name,
        guest_phone: b.guest_phone,
        check_in_date: b.check_in_date,
        check_out_date: b.check_out_date,
        status: b.status,
        source: b.source,
        room_id: b.room_id,
        room_name: room?.name ?? "Room",
        room_number: room?.room_number ?? "",
        room_total_paise: b.room_total_paise,
        food_total_paise: b.food_total_paise,
        extra_charges_paise: b.extra_charges_paise ?? 0,
        discount_paise: b.discount_paise,
        advance_paid_paise: b.advance_paid_paise,
        final_balance_paise: b.final_balance_paise,
        bill_status: b.bill_status ?? "DRAFT",
        updated_at: b.updated_at,
      };
    }),
    foodMenu: (menu ?? []).map((m) => ({
      id: m.id,
      name_en: m.name_en,
      name_hi: m.name_hi,
      name_mr: m.name_mr,
      category: m.category,
      item_type: m.item_type ?? "IN_HOUSE",
      unit: m.unit ?? "PLATE",
      price_paise: m.price_paise,
      current_stock: m.current_stock ?? 0,
      low_stock_limit: m.low_stock_limit ?? 5,
      image_url: m.image_url ?? null,
      is_available: m.is_available,
      show_on_booking_site: m.show_on_booking_site ?? true,
      sales_count: salesCounts[m.id] ?? 0,
    })),
  });
}
