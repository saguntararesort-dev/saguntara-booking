import { redirect } from "next/navigation";
import {
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import SettingsClient from "@/components/dashboard/SettingsClient";

export default async function SettingsPage() {
  const session = await getCurrentUserWithRole();
  if (!session || !canAccessOwnerFinance(session.role)) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const [{ data: homestay }, { data: rooms }, { data: menu }, { data: media }] =
    await Promise.all([
      supabase.from("homestays").select("*").limit(1).maybeSingle(),
      supabase
        .from("rooms")
        .select("*")
        .order("room_number", { ascending: true }),
      supabase
        .from("food_menu")
        .select("*")
        .order("category", { ascending: true }),
      supabase
        .from("property_media")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

  return (
    <SettingsClient
      initialHomestay={homestay ?? null}
      initialRooms={rooms ?? []}
      initialMenu={menu ?? []}
      initialMedia={media ?? []}
    />
  );
}
