import { NextResponse } from "next/server";
import { createFoodOrderSchema } from "@/lib/validations/food";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { validateFoodOrderLeadTime } from "@/services/food-rules";

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createFoodOrderSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid food order payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const scheduledDate = new Date(input.scheduledFor);

    const leadTime = validateFoodOrderLeadTime({
      scheduledFor: scheduledDate,
      isCustomRequest: input.isCustomRequest,
    });

    if (!leadTime.allowed) {
      return NextResponse.json(
        {
          error: leadTime.reason,
          requiredHours: leadTime.requiredHours,
          actualHours: Number(leadTime.actualHours.toFixed(1)),
        },
        { status: 422 }
      );
    }

    const ssrClient = await createClient();
    const {
      data: { user },
    } = await ssrClient.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to place food orders" },
        { status: 401 }
      );
    }

    const serviceClient = createServiceClient();
    const { data: profile } = await serviceClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const { data: booking } = await serviceClient
      .from("bookings")
      .select(
        "id, guest_id, status, room_total_paise, food_total_paise, discount_paise, advance_paid_paise"
      )
      .eq("id", input.bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const isStaff =
      profile?.role === "owner" || profile?.role === "manager";
    if (!isStaff && booking.guest_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (booking.status !== "CONFIRMED" && booking.status !== "CHECKED_IN") {
      return NextResponse.json(
        { error: "Food orders can only be added to confirmed or checked-in bookings" },
        { status: 400 }
      );
    }

    let itemNameSnapshot = input.customItemName ?? "Custom Malvani Request";
    let category: "FISH" | "CHICKEN" | "VEG" | "MALVANI_NASHTA" = "VEG";
    let unitPricePaise = 0;

    if (!input.isCustomRequest && input.menuItemId) {
      const { data: menuItem } = await serviceClient
        .from("food_menu")
        .select("*")
        .eq("id", input.menuItemId)
        .eq("is_available", true)
        .maybeSingle();

      if (!menuItem) {
        return NextResponse.json(
          { error: "Menu item not found or unavailable" },
          { status: 404 }
        );
      }

      itemNameSnapshot = menuItem.name_en;
      category = menuItem.category;
      unitPricePaise = menuItem.price_paise;
    }

    const totalPricePaise = unitPricePaise * input.quantity;

    const { data: foodOrder, error: orderError } = await serviceClient
      .from("food_orders")
      .insert({
        booking_id: booking.id,
        menu_item_id: input.menuItemId ?? null,
        item_name_snapshot: itemNameSnapshot,
        category,
        quantity: input.quantity,
        unit_price_paise: unitPricePaise,
        total_price_paise: totalPricePaise,
        is_custom_request: input.isCustomRequest,
        custom_notes: input.customNotes ?? null,
        meal_slot: input.mealSlot,
        scheduled_for: scheduledDate.toISOString(),
        status: "PENDING",
      })
      .select("*")
      .single();

    if (orderError || !foodOrder) {
      return NextResponse.json(
        { error: "Failed to create food order" },
        { status: 500 }
      );
    }

    const newFoodTotal = booking.food_total_paise + totalPricePaise;
    const newFinalBalance = Math.max(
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
        final_balance_paise: newFinalBalance,
      })
      .eq("id", booking.id);

    return NextResponse.json({ foodOrder }, { status: 201 });
  } catch (error) {
    console.error("[food-orders]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
