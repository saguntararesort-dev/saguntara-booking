import { createClient } from "@/lib/supabase/server";
import DashboardInventorySection from "@/components/dashboard/DashboardInventorySection";

export const dynamic = "force-dynamic";

export default async function RoomsMenuPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab =
    tab === "ROOM" || tab === "FOOD" || tab === "BEVERAGE" || tab === "ADDON"
      ? tab
      : "ALL";

  const supabase = await createClient();
  const [{ data: homestay }, { data: rooms }, { data: menuItems }] =
    await Promise.all([
      supabase.from("homestays").select("id").limit(1).maybeSingle(),
      supabase
        .from("rooms")
        .select(
          "id, homestay_id, item_code, name, room_number, category, room_category, default_ac_mode, base_rate_paise, allow_ac_switch, non_ac_rate_paise, extra_adult_rate_paise, base_capacity, max_capacity, extra_bed_allowed, extra_bed_rate, show_on_booking_page, image_url, max_adults, bed_type, description, search_keywords, is_active"
        )
        .eq("is_archived", false)
        .order("room_number", { ascending: true }),
      supabase
        .from("food_menu")
        .select(
          "id, homestay_id, item_code, name_en, category, item_type, cuisine_type, sub_category, unit, pieces_or_portion, price_paise, manual_price_on_bill, is_price_editable, search_keywords, image_url, show_on_booking_page, is_available"
        )
        .eq("is_archived", false)
        .order("name_en", { ascending: true }),
    ]);

  return (
    <div className="space-y-4">
      <DashboardInventorySection
        homestayId={homestay?.id ?? ""}
        rooms={rooms ?? []}
        menuItems={menuItems ?? []}
        initialTab={initialTab}
      />
    </div>
  );
}
