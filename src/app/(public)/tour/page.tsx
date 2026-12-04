import VisualTourClient, {
  type TourMediaItem,
} from "@/components/public/VisualTourClient";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const FALLBACK_SPACES: TourMediaItem[] = [
  {
    id: "s1",
    category: "ROOMS",
    media_type: "PHOTO",
    title: "Sagarika Courtyard Suite (Room 101)",
    subtitle: "King bed · AC / Non-AC switchable · Up to 4 Guests",
    media_url: "",
  },
  {
    id: "s2",
    category: "BATHROOM",
    media_type: "PHOTO",
    title: "Attached Stone Bathroom",
    subtitle: "24/7 hot water geyser · Fresh cotton towels",
    media_url: "",
  },
  {
    id: "s3",
    category: "BALCONY",
    media_type: "PHOTO",
    title: "Private Palm Balcony & Sit-Out",
    subtitle: "Shaded cane seating · Morning Konkan tea spot",
    media_url: "",
  },
  {
    id: "s4",
    category: "BEACH",
    media_type: "PHOTO",
    title: "Tarkarli Beach (5 Mins Walk)",
    subtitle: "Clean Konkan shore · Sunset walk & water sports",
    media_url: "",
  },
];

export default async function TourPage() {
  let mediaItems: TourMediaItem[] = FALLBACK_SPACES;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    try {
      const client = createServiceClient();
      const { data } = await client
        .from("property_media")
        .select("id, category, media_type, title, subtitle, media_url")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (data && data.length > 0) {
        mediaItems = data;
      }
    } catch {
      // Fallback to static preview items
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <VisualTourClient items={mediaItems} />
    </main>
  );
}
