import BookingSearchClient, {
  type PublicRoomCard,
} from "@/components/public/BookingSearchClient";
import MalvaniMenuExplorer, {
  type MenuItemCard,
} from "@/components/public/MalvaniMenuExplorer";
import GuestFaqAndReviews from "@/components/public/GuestFaqAndReviews";
import { createServiceClient } from "@/lib/supabase/server";
import {
  getTopPopularIdsByCategory,
  type MenuSalesStat,
} from "@/services/inventory";

export const dynamic = "force-dynamic";

const FALLBACK_MENU: MenuItemCard[] = [
  {
    id: "m1",
    category: "FISH",
    name_en: "Surmai Thali (Kingfish Fry & Curry)",
    name_mr: "सुरमई थाळी",
    name_hi: "सुरमई थाली",
    price_paise: 45000,
  },
  {
    id: "m2",
    category: "CHICKEN",
    name_en: "Malvani Kombdi Vade",
    name_mr: "मालवणी कोंबडी वडे",
    name_hi: "मालवणी कोंबडी वडे",
    price_paise: 38000,
  },
  {
    id: "m3",
    category: "VEG",
    name_en: "Konkan Veg Thali with Solkadhi",
    name_mr: "कोकण शाकाहारी थाळी व सोलकढी",
    name_hi: "कोंकण वेज थाली और सोलकढ़ी",
    price_paise: 26000,
  },
  {
    id: "m4",
    category: "MALVANI_NASHTA",
    name_en: "Ghavne & Chutney / Kanda Poha",
    name_mr: "घावणे चटणी / कांदा पोहे",
    name_hi: "घावणे चटनी / कांदा पोहा",
    price_paise: 12000,
  },
];

export default async function HomePage() {
  let rooms: PublicRoomCard[] = [];
  let menuItems: MenuItemCard[] = FALLBACK_MENU;
  let homestayProfile: {
    name: string;
    tagline: string | null;
    hero_subtitle: string | null;
    address: string;
    phone: string;
    google_maps_url: string | null;
  } = {
    name: "Saguntara Homestay",
    tagline: "Coastal Konkan · Authentic Hospitality",
    hero_subtitle:
      "Wake up to coconut palms and coastal breezes. Reserve your AC or Non-AC room with just 50% Razorpay advance, instant 15-minute checkout protection, and home-cooked Malvani meals.",
    address: "Coastal Konkan, Sindhudurg, Maharashtra",
    phone: "+919876543210",
    google_maps_url: null,
  };

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    try {
      const client = createServiceClient();
      const { data: dbHomestay } = await client
        .from("homestays")
        .select("name, tagline, hero_subtitle, address, phone, google_maps_url")
        .limit(1)
        .maybeSingle();

      if (dbHomestay) {
        homestayProfile = {
          name: dbHomestay.name,
          tagline: dbHomestay.tagline,
          hero_subtitle: dbHomestay.hero_subtitle,
          address: dbHomestay.address,
          phone: dbHomestay.phone,
          google_maps_url: dbHomestay.google_maps_url,
        };
      }

      const { data: dbRooms } = await client
        .from("rooms")
        .select(
          "id, name, room_number, category, base_rate_paise, allow_ac_switch, non_ac_rate_paise, max_adults, max_children, amenities, description, image_url, bed_type, bathroom_type, has_balcony, weekend_rate_paise, discount_enabled, discount_percent, photos"
        )
        .eq("is_active", true)
        .eq("is_archived", false)
        .order("base_rate_paise", { ascending: true });

      if (dbRooms && dbRooms.length > 0) {
        rooms = dbRooms as unknown as PublicRoomCard[];
      }

      const { data: dbMenu } = await client
        .from("food_menu")
        .select(
          "id, category, name_en, name_mr, name_hi, price_paise, item_type, cuisine_type, meal_slot, unit, image_url"
        )
        .eq("is_available", true)
        .eq("is_archived", false)
        .eq("show_on_booking_site", true);

      if (dbMenu && dbMenu.length > 0) {
        const now = Date.now();
        const thirtyDaysAgoIso = new Date(now - 30 * 86400000).toISOString();
        const ninetyDaysAgoIso = new Date(now - 90 * 86400000).toISOString();
        const { data: recentOrders } = await client
          .from("food_orders")
          .select("menu_item_id, quantity, created_at")
          .gte("created_at", ninetyDaysAgoIso);

        const agg = new Map<string, MenuSalesStat>();
        for (const o of recentOrders ?? []) {
          if (!o.menu_item_id) continue;
          const cur = agg.get(o.menu_item_id) ?? {
            menuItemId: o.menu_item_id,
            unitsSold30d: 0,
            unitsSold90d: 0,
          };
          const qty = o.quantity ?? 1;
          cur.unitsSold90d += qty;
          if (o.created_at >= thirtyDaysAgoIso) {
            cur.unitsSold30d += qty;
          }
          agg.set(o.menu_item_id, cur);
        }

        const popularIds = getTopPopularIdsByCategory(
          dbMenu,
          Array.from(agg.values())
        );
        menuItems = dbMenu.map((item) => ({
          ...item,
          isPopular: popularIds.has(item.id),
        }));
      }
    } catch {
      // Fallback to static preview data if DB is not yet migrated
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-14 px-4 py-8 sm:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-900 via-amber-800 to-stone-900 px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-200">
            {homestayProfile.tagline || "Coastal Konkan · Authentic Hospitality"}
          </p>
          <h1 className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
            {homestayProfile.name}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-amber-100 sm:text-base">
            {homestayProfile.hero_subtitle ||
              "Wake up to coconut palms and coastal breezes. Reserve your AC or Non-AC room with just 50% Razorpay advance, instant 15-minute checkout protection, and home-cooked Malvani meals."}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-amber-200">
            <span>📍 {homestayProfile.address}</span>
            <span>📞 {homestayProfile.phone}</span>
            {homestayProfile.google_maps_url && (
              <a
                href={homestayProfile.google_maps_url}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-white"
              >
                View on Google Maps ↗
              </a>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
              50% Advance · 50% at Check-in
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
              15-Min Instant Lock
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
              Fresh Malvani Kitchen
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
              Direct Owner Pricing
            </span>
          </div>
        </div>
      </section>

      <BookingSearchClient initialRooms={rooms} />

      <MalvaniMenuExplorer items={menuItems} />

      <GuestFaqAndReviews />
    </main>
  );
}
