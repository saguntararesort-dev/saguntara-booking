import { redirect } from "next/navigation";
import {
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import SettingsClient from "@/components/dashboard/SettingsClient";

export default async function SettingsPage() {
  const session = await getCurrentUserWithRole();
  if (!session || !canAccessOwnerFinance(session.role)) {
    redirect("/dashboard");
  }

  const supabase = createServiceClient();
  const [
    { data: homestay },
    { data: rooms },
    { data: menu },
    { data: media },
    { data: customAmenities },
    { data: wholesalers },
    { data: auditLogs },
  ] = await Promise.all([
    supabase.from("homestays").select("*").limit(1).maybeSingle(),
    supabase
      .from("rooms")
      .select("*")
      .eq("is_archived", false)
      .order("room_number", { ascending: true }),
    supabase
      .from("food_menu")
      .select("*")
      .eq("is_archived", false)
      .order("category", { ascending: true }),
    supabase
      .from("property_media")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("custom_amenities")
      .select("id, label")
      .order("label", { ascending: true }),
    supabase
      .from("wholesalers")
      .select("id, name, phone")
      .order("name", { ascending: true }),
    supabase
      .from("audit_logs")
      .select("id, actor_role, action, entity_type, entity_id, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return (
    <SettingsClient
      initialHomestay={homestay ?? null}
      initialRooms={rooms ?? []}
      initialMenu={menu ?? []}
      initialMedia={media ?? []}
      initialCustomAmenities={customAmenities ?? []}
      initialWholesalers={wholesalers ?? []}
      initialAuditLogs={auditLogs ?? []}
    />
  );
}
