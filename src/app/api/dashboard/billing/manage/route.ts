import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  posCustomItemSchema,
  posRemoveItemSchema,
  posUpdateBillSchema,
} from "@/lib/validations/settings";
import { createServiceClient } from "@/lib/supabase/server";

async function recalculateBookingTotals(bookingId: string) {
  const serviceClient = createServiceClient();
  const [{ data: booking }, { data: orders }] = await Promise.all([
    serviceClient
      .from("bookings")
      .select("id, room_total_paise, discount_paise, advance_paid_paise")
      .eq("id", bookingId)
      .single(),
    serviceClient
      .from("food_orders")
      .select("total_price_paise")
      .eq("booking_id", bookingId)
      .neq("status", "CANCELLED"),
  ]);

  if (!booking) return null;

  const foodTotalPaise = (orders ?? []).reduce(
    (sum, o) => sum + o.total_price_paise,
    0
  );
  const finalBalancePaise = Math.max(
    0,
    booking.room_total_paise +
      foodTotalPaise -
      booking.discount_paise -
      booking.advance_paid_paise
  );

  const { data: updated } = await serviceClient
    .from("bookings")
    .update({
      food_total_paise: foodTotalPaise,
      final_balance_paise: finalBalancePaise,
    })
    .eq("id", bookingId)
    .select("*")
    .single();

  return updated;
}

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = posCustomItemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid custom charge payload" },
      { status: 400 }
    );
  }

  const { bookingId, itemName, unitPricePaise, quantity, mealSlot } =
    parsed.data;
  const serviceClient = createServiceClient();

  const { error: insertError } = await serviceClient
    .from("food_orders")
    .insert({
      booking_id: bookingId,
      menu_item_id: null,
      item_name_snapshot: itemName,
      category: "VEG",
      quantity,
      unit_price_paise: unitPricePaise,
      total_price_paise: unitPricePaise * quantity,
      is_custom_request: true,
      meal_slot: mealSlot,
      scheduled_for: new Date().toISOString(),
      status: "SERVED",
    });

  if (insertError) {
    return NextResponse.json(
      { error: "Failed to add custom charge" },
      { status: 500 }
    );
  }

  const updated = await recalculateBookingTotals(bookingId);
  return NextResponse.json({ booking: updated }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = posUpdateBillSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bill edit payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const serviceClient = createServiceClient();

  const { data: existing } = await serviceClient
    .from("bookings")
    .select(
      "id, room_total_paise, food_total_paise, discount_paise, advance_paid_paise"
    )
    .eq("id", d.bookingId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const roomTotal = d.roomTotalPaise ?? existing.room_total_paise;
  const discount = d.discountPaise ?? existing.discount_paise;
  const advancePaid = d.advancePaidPaise ?? existing.advance_paid_paise;
  const finalBalance = Math.max(
    0,
    roomTotal + existing.food_total_paise - discount - advancePaid
  );

  const { data: updated, error } = await serviceClient
    .from("bookings")
    .update({
      room_total_paise: roomTotal,
      discount_paise: discount,
      advance_paid_paise: advancePaid,
      final_balance_paise: finalBalance,
    })
    .eq("id", d.bookingId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update bill" },
      { status: 500 }
    );
  }

  return NextResponse.json({ booking: updated });
}

export async function DELETE(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = posRemoveItemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid item removal payload" },
      { status: 400 }
    );
  }

  const serviceClient = createServiceClient();
  const { error } = await serviceClient
    .from("food_orders")
    .delete()
    .eq("id", parsed.data.orderId)
    .eq("booking_id", parsed.data.bookingId);

  if (error) {
    return NextResponse.json(
      { error: "Failed to remove item" },
      { status: 500 }
    );
  }

  const updated = await recalculateBookingTotals(parsed.data.bookingId);
  return NextResponse.json({ booking: updated });
}
