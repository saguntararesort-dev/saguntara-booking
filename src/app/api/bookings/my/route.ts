import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const ssrClient = await createClient();
  const {
    data: { user },
  } = await ssrClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ authenticated: false, bookings: [], menu: [] });
  }

  const serviceClient = createServiceClient();
  const [{ data: bookings }, { data: menu }] = await Promise.all([
    serviceClient
      .from("bookings")
      .select(
        "id, booking_code, guest_name, guest_email, check_in_date, check_out_date, status, room_total_paise, food_total_paise, discount_paise, advance_paid_paise, final_balance_paise, refund_amount_paise, refund_status, rooms(room_number, name), food_orders(id, item_name_snapshot, quantity, unit_price_paise, status)"
      )
      .or(
        user.email
          ? `guest_id.eq.${user.id},guest_email.eq.${user.email}`
          : `guest_id.eq.${user.id}`
      )
      .order("check_in_date", { ascending: false })
      .limit(20),
    serviceClient
      .from("food_menu")
      .select("id, name_en, name_mr, category, price_paise")
      .eq("is_available", true)
      .eq("show_on_booking_site", true)
      .eq("is_archived", false)
      .order("category", { ascending: true }),
  ]);

  return NextResponse.json({
    authenticated: true,
    userEmail: user.email ?? null,
    bookings: bookings ?? [],
    menu: menu ?? [],
  });
}
