import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { posAddItemSchema } from "@/lib/validations/settings";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = posAddItemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid POS item payload" },
      { status: 400 }
    );
  }

  const {
    bookingId,
    menuItemId,
    quantity,
    mealSlot,
    unitPriceOverridePaise,
    overrideNote,
  } = parsed.data;
  const serviceClient = createServiceClient();

  const [{ data: booking }, { data: menuItem }] = await Promise.all([
    serviceClient
      .from("bookings")
      .select(
        "id, room_total_paise, food_total_paise, discount_paise, advance_paid_paise"
      )
      .eq("id", bookingId)
      .maybeSingle(),
    serviceClient
      .from("food_menu")
      .select("id, name_en, category, price_paise, item_type, current_stock")
      .eq("id", menuItemId)
      .maybeSingle(),
  ]);

  if (!booking || !menuItem) {
    return NextResponse.json(
      { error: "Booking or menu item not found" },
      { status: 404 }
    );
  }

  const unitPricePaise = unitPriceOverridePaise ?? menuItem.price_paise;
  const totalPricePaise = unitPricePaise * quantity;

  const { data: order, error: insertError } = await serviceClient
    .from("food_orders")
    .insert({
      booking_id: booking.id,
      menu_item_id: menuItem.id,
      item_name_snapshot: menuItem.name_en,
      category: menuItem.category,
      quantity,
      unit_price_paise: unitPricePaise,
      total_price_paise: totalPricePaise,
      custom_notes: overrideNote ?? null,
      meal_slot: mealSlot,
      scheduled_for: new Date().toISOString(),
      status: "SERVED",
    })
    .select("*")
    .single();

  if (insertError) {
    return NextResponse.json(
      { error: "Failed to add item to bill" },
      { status: 500 }
    );
  }

  // Auto-deduct stock for RETAIL items
  if (menuItem.item_type === "RETAIL") {
    const nextStock = Math.max(0, menuItem.current_stock - quantity);
    await serviceClient
      .from("food_menu")
      .update({ current_stock: nextStock })
      .eq("id", menuItem.id);
  }

  const newFoodTotal = booking.food_total_paise + totalPricePaise;
  const newBalance = Math.max(
    0,
    booking.room_total_paise +
      newFoodTotal -
      booking.discount_paise -
      booking.advance_paid_paise
  );

  await serviceClient
    .from("bookings")
    .update({
      food_total_paise: newFoodTotal,
      final_balance_paise: newBalance,
    })
    .eq("id", booking.id);

  return NextResponse.json(
    { order, foodTotalPaise: newFoodTotal, finalBalancePaise: newBalance },
    { status: 201 }
  );
}
