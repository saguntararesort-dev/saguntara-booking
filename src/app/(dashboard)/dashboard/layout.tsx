import { redirect } from "next/navigation";
import {
  canAccessDashboard,
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { formatDateDDMMYYYY } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import RealtimeBookingAlert from "@/components/dashboard/RealtimeBookingAlert";
import DashboardShell, {
  type ShellQuickSearchItem,
} from "@/components/dashboard/DashboardShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentUserWithRole();

  if (!session) {
    redirect("/login?redirect=/dashboard");
  }

  if (!canAccessDashboard(session.role)) {
    redirect("/my-bookings");
  }

  const isOwner = canAccessOwnerFinance(session.role);
  const isBeta = process.env.NEXT_PUBLIC_APP_ENV === "beta";
  const todayFormatted = formatDateDDMMYYYY(
    new Date().toISOString().slice(0, 10)
  );

  const supabase = await createClient();
  const [{ data: rooms }, { data: bookingRooms }, { data: recentBookings }] =
    await Promise.all([
      supabase
        .from("rooms")
        .select(
          "id, name, room_number, category, room_category, base_rate_paise, allow_ac_switch, non_ac_rate_paise, base_capacity, max_capacity, extra_bed_allowed, extra_bed_rate"
        )
        .eq("is_active", true)
        .eq("is_archived", false)
        .order("room_number", { ascending: true }),
      supabase
        .from("booking_rooms")
        .select("room_id, check_in_date, check_out_date, status")
        .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"]),
      supabase
        .from("bookings")
        .select(
          "id, booking_code, guest_name, guest_phone, status, rooms(room_number, name)"
        )
        .eq("is_archived", false)
        .order("created_at", { ascending: false })
        .limit(15),
    ]);

  const bookedBlocks = (bookingRooms ?? []).map((br) => ({
    roomId: br.room_id,
    checkInDate: br.check_in_date,
    checkOutDate: br.check_out_date,
    status: br.status,
  }));

  const quickSearchBookings: ShellQuickSearchItem[] = (
    recentBookings ?? []
  ).map((b) => {
    const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
    return {
      id: b.id,
      booking_code: b.booking_code,
      guest_name: b.guest_name,
      guest_phone: b.guest_phone,
      room_label: room ? `Room ${room.room_number} (${room.name})` : "Room",
      status: b.status,
    };
  });

  return (
    <DashboardShell
      isOwner={isOwner}
      isBeta={isBeta}
      todayFormatted={todayFormatted}
      userEmail={session.email ?? "Staff"}
      userRole={session.role}
      rooms={rooms ?? []}
      bookedBlocks={bookedBlocks}
      quickSearchBookings={quickSearchBookings}
    >
      <RealtimeBookingAlert />
      {children}
    </DashboardShell>
  );
}
