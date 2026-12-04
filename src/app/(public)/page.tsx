import BookingSearchClient, {
  type PublicRoomCard,
} from "@/components/public/BookingSearchClient";
import { createServiceClient } from "@/lib/supabase/server";
import { formatInr } from "@/services/pricing";

export const dynamic = "force-dynamic";

const FALLBACK_ROOMS: PublicRoomCard[] = [
  {
    id: "00000000-0000-0000-0000-000000000101",
    name: "Konkan Breeze AC Suite",
    room_number: "101",
    category: "AC",
    base_rate_paise: 320000,
    max_adults: 3,
    max_children: 2,
    amenities: ["Split AC", "Wi-Fi", "Hot Water", "Balcony"],
    description: "Spacious air-conditioned room with coconut-grove views.",
  },
  {
    id: "00000000-0000-0000-0000-000000000102",
    name: "Malvani Courtyard Non-AC",
    room_number: "102",
    category: "NON_AC",
    base_rate_paise: 200000,
    max_adults: 2,
    max_children: 1,
    amenities: ["Ceiling Fan", "Wi-Fi", "Hot Water", "Veranda"],
    description: "Naturally ventilated traditional Konkan courtyard room.",
  },
];

const FALLBACK_MENU = [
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
  let rooms: PublicRoomCard[] = FALLBACK_ROOMS;
  let menuItems = FALLBACK_MENU;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    try {
      const client = createServiceClient();
      const { data: dbRooms } = await client
        .from("rooms")
        .select(
          "id, name, room_number, category, base_rate_paise, max_adults, max_children, amenities, description"
        )
        .eq("is_active", true)
        .order("base_rate_paise", { ascending: true });

      if (dbRooms && dbRooms.length > 0) {
        rooms = dbRooms;
      }

      const { data: dbMenu } = await client
        .from("food_menu")
        .select("id, category, name_en, name_mr, name_hi, price_paise")
        .eq("is_available", true);

      if (dbMenu && dbMenu.length > 0) {
        menuItems = dbMenu;
      }
    } catch {
      // Fallback to static preview data if DB is not yet migrated
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-14 px-4 py-10">
      <section className="rounded-3xl bg-gradient-to-br from-amber-900 via-amber-800 to-stone-900 px-6 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-200">
          Coastal Konkan &middot; Authentic Hospitality
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
          Saguntara Homestay
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-amber-100 sm:text-base">
          Book comfortable AC &amp; Non-AC rooms with instant 50% Razorpay
          advance confirmation, 15-minute soft lock protection, and fresh
          home-cooked Malvani meals.
        </p>
      </section>

      <BookingSearchClient initialRooms={rooms} />

      <section id="malvani-menu" className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">
            Malvani Home-Cooked Menu
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 sm:grid-cols-3">
            <p>
              <strong>English:</strong> Standard Malvani menu orders require at
              least <strong>15 hours</strong> advance notice. Custom dish
              requests require <strong>24 hours</strong>.
            </p>
            <p>
              <strong>मराठी:</strong> मालवणी मेन्यू ऑर्डर किमान{" "}
              <strong>१५ तास</strong> आधी आणि खास विनंती किमान{" "}
              <strong>२४ तास</strong> आधी देणे आवश्यक आहे.
            </p>
            <p>
              <strong>हिन्दी:</strong> मानक मालवणी भोजन ऑर्डर कम से कम{" "}
              <strong>15 घंटे</strong> पहले और कस्टम अनुरोध{" "}
              <strong>24 घंटे</strong> पहले दें।
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {menuItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
            >
              <span className="inline-block rounded bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                {item.category.replace("_", " ")}
              </span>
              <h3 className="mt-2 font-semibold text-stone-900">
                {item.name_en}
              </h3>
              <p className="text-xs text-stone-500">
                {item.name_mr} &middot; {item.name_hi}
              </p>
              <p className="mt-3 text-base font-bold text-amber-900">
                {formatInr(item.price_paise)}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
