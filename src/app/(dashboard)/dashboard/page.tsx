import { createClient } from "@/lib/supabase/server";
import TapeChart from "@/components/dashboard/TapeChart";
import DashboardBookingsClient, {
  type DashboardBookingRow,
} from "@/components/dashboard/DashboardBookingsClient";
import { formatInr } from "@/services/pricing";

export default async function DashboardPage() {
  const supabase = await createClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    { data: rooms },
    { data: bookings },
    { data: bookingRooms },
    { data: otaBlocks },
  ] = await Promise.all([
    supabase
      .from("rooms")
      .select(
        "id, name, room_number, category, base_rate_paise, non_ac_rate_paise, is_active, housekeeping_status"
      )
      .eq("is_active", true)
      .eq("is_archived", false)
      .order("room_number", { ascending: true }),
    supabase
      .from("bookings")
      .select("*, rooms(room_number, name)")
      .eq("is_archived", false)
      .order("check_in_date", { ascending: false })
      .limit(35),
    supabase
      .from("booking_rooms")
      .select("booking_id, room_id, check_in_date, check_out_date, selected_mode, status")
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"]),
    supabase
      .from("external_calendar_blocks")
      .select("id, room_id, source, summary, start_date, end_date"),
  ]);

  const activeRooms = rooms ?? [];
  const allBookings = bookings ?? [];
  const bookingMap = new Map(allBookings.map((b) => [b.id, b]));

  const tapeBlocks = [
    ...(bookingRooms ?? []).map((br) => {
      const b = bookingMap.get(br.booking_id);
      return {
        bookingId: br.booking_id,
        bookingCode: b?.booking_code ?? "",
        guestName: b?.guest_name ?? "Guest",
        roomId: br.room_id,
        checkInDate: br.check_in_date,
        checkOutDate: br.check_out_date,
        status: br.status,
      };
    }),
    ...allBookings
      .filter(
        (b) => !(bookingRooms ?? []).some((br) => br.booking_id === b.id)
      )
      .map((b) => ({
        bookingId: b.id,
        bookingCode: b.booking_code,
        guestName: b.guest_name,
        roomId: b.room_id,
        checkInDate: b.check_in_date,
        checkOutDate: b.check_out_date,
        status: b.status,
      })),
  ];

  const activeCount = allBookings.filter(
    (b) => b.status === "CONFIRMED" || b.status === "CHECKED_IN"
  ).length;
  const totalBalanceDue = allBookings
    .filter((b) => b.status === "CONFIRMED" || b.status === "CHECKED_IN")
    .reduce((sum, b) => sum + b.final_balance_paise, 0);
  const todaysCheckIns = allBookings.filter(
    (b) =>
      b.check_in_date === todayIso &&
      b.status !== "CANCELLED" &&
      b.status !== "EXPIRED"
  ).length;

  return (
    <div className="space-y-5">
      {/* Compact 4-Card KPI Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Active Rooms
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#1C1917] dark:text-[#F5F5F4]">
            {activeRooms.length} Rooms
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Confirmed / Checked-In Stays
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#047857]">
            {activeCount} Stays
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Balance Due (Active)
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#B91C1C] dark:text-[#FCA5A5]">
            {formatInr(totalBalanceDue)}
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Today&apos;s Check-ins
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#0369A1] dark:text-[#38BDF8]">
            {todaysCheckIns} Arrivals
          </span>
        </article>
      </section>

      <TapeChart
        rooms={activeRooms.map((r) => ({
          id: r.id,
          name: r.name,
          room_number: r.room_number,
          housekeeping_status: r.housekeeping_status ?? "CLEAN",
        }))}
        bookings={tapeBlocks}
        otaBlocks={(otaBlocks ?? []).map((o) => ({
          id: o.id,
          roomId: o.room_id,
          source: o.source,
          summary: o.summary,
          startDate: o.start_date,
          endDate: o.end_date,
        }))}
      />

      <DashboardBookingsClient
        rooms={activeRooms.map((r) => ({
          id: r.id,
          name: r.name,
          room_number: r.room_number,
          category: r.category,
          base_rate_paise: r.base_rate_paise,
          non_ac_rate_paise: r.non_ac_rate_paise,
        }))}
        initialBookings={allBookings.map((b): DashboardBookingRow => {
          const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
          const assignedRows = (bookingRooms ?? []).filter(
            (br) => br.booking_id === b.id
          );
          const assignedIds = assignedRows.map((br) => br.room_id);
          const roomModes: Record<string, "AC" | "NON_AC"> = {};
          for (const br of assignedRows) {
            roomModes[br.room_id] =
              br.selected_mode === "NON_AC" ? "NON_AC" : "AC";
          }
          return {
            id: b.id,
            booking_code: b.booking_code,
            customer_id: (b as { customer_id?: string | null }).customer_id ?? null,
            guest_name: b.guest_name,
            guest_phone: b.guest_phone,
            check_in_date: b.check_in_date,
            check_out_date: b.check_out_date,
            status: b.status,
            source: b.source,
            room_id: b.room_id,
            room_ids: assignedIds.length > 0 ? assignedIds : [b.room_id],
            room_modes: roomModes,
            room_name: room?.name ?? "Room",
            room_number: room?.room_number ?? "",
            room_total_paise: b.room_total_paise,
            food_total_paise: b.food_total_paise,
            extra_charges_paise: b.extra_charges_paise ?? 0,
            discount_paise: b.discount_paise,
            advance_paid_paise: b.advance_paid_paise,
            final_balance_paise: b.final_balance_paise,
            bill_status: b.bill_status ?? "DRAFT",
            updated_at: b.updated_at,
          };
        })}
      />
    </div>
  );
}
