import { createClient } from "@/lib/supabase/server";
import BillingPosClient, {
  type PosBooking,
} from "@/components/dashboard/BillingPosClient";

export default async function BillingPage() {
  const supabase = await createClient();

  const [{ data: bookings }, { data: menuItems }] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_name, check_in_date, check_out_date, status, room_total_paise, food_total_paise, discount_paise, advance_paid_paise, rooms(room_number, name), food_orders(id, item_name_snapshot, quantity, total_price_paise, meal_slot)"
      )
      .in("status", ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "CHECKED_OUT"])
      .order("check_in_date", { ascending: false })
      .limit(30),
    supabase
      .from("food_menu")
      .select("id, name_en, category, price_paise")
      .eq("is_available", true)
      .order("category", { ascending: true }),
  ]);

  const posBookings: PosBooking[] = (bookings ?? []).map((b) => {
    const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
    const foodOrders = Array.isArray(b.food_orders) ? b.food_orders : [];
    return {
      id: b.id,
      booking_code: b.booking_code,
      guest_name: b.guest_name,
      check_in_date: b.check_in_date,
      check_out_date: b.check_out_date,
      status: b.status,
      room_total_paise: b.room_total_paise,
      food_total_paise: b.food_total_paise,
      discount_paise: b.discount_paise,
      advance_paid_paise: b.advance_paid_paise,
      roomLabel: room ? `Room ${room.room_number} (${room.name})` : "Room",
      foodOrders,
    };
  });

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
          1-Tap Homestay &amp; Food POS Billing
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Tap any food or service item to add it straight to the guest&apos;s
          bill. Formula:{" "}
          <code>Final Balance = Room + Food - Discount - 50% Advance</code>
        </p>
      </div>

      <BillingPosClient
        bookings={posBookings}
        menuItems={menuItems ?? []}
      />
    </div>
  );
}
