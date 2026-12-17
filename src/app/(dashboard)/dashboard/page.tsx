import { createClient } from "@/lib/supabase/server";
import WalkInBookingForm from "@/components/dashboard/WalkInBookingForm";
import TapeChart from "@/components/dashboard/TapeChart";
import DashboardBookingsClient, {
  type DashboardBookingRow,
} from "@/components/dashboard/DashboardBookingsClient";
import DashboardInventorySection from "@/components/dashboard/DashboardInventorySection";
import { formatInr } from "@/services/pricing";

export default async function DashboardPage() {
  const supabase = await createClient();

  const [
    { data: homestay },
    { data: rooms },
    { data: menuItems },
    { data: bookings },
    { data: bookingRooms },
    { data: otaBlocks },
  ] = await Promise.all([
    supabase.from("homestays").select("id").limit(1).maybeSingle(),
    supabase
      .from("rooms")
      .select(
        "id, homestay_id, item_code, name, room_number, category, room_category, default_ac_mode, base_rate_paise, allow_ac_switch, non_ac_rate_paise, extra_adult_rate_paise, max_adults, bed_type, description, search_keywords, is_active, housekeeping_status"
      )
      .eq("is_archived", false)
      .order("room_number", { ascending: true }),
    supabase
      .from("food_menu")
      .select(
        "id, homestay_id, item_code, name_en, category, item_type, cuisine_type, sub_category, unit, pieces_or_portion, price_paise, manual_price_on_bill, is_price_editable, search_keywords, is_available"
      )
      .eq("is_archived", false)
      .order("name_en", { ascending: true }),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, source, room_id, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, updated_at, rooms(room_number, name)"
      )
      .eq("is_archived", false)
      .order("check_in_date", { ascending: false })
      .limit(35),
    supabase
      .from("booking_rooms")
      .select("booking_id, room_id, check_in_date, check_out_date, status, rooms(room_number, name)")
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"]),
    supabase
      .from("external_calendar_blocks")
      .select("id, room_id, source, summary, start_date, end_date"),
  ]);

  const allRooms = rooms ?? [];
  const activeRooms = allRooms.filter((r) => r.is_active);
  const allMenuItems = menuItems ?? [];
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-2xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
          Operations &amp; Walk-In Desk
        </h1>
        <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
          Create walk-in or phone reservations and monitor live bookings.
        </p>
      </div>

      {/* KPI Summary Row */}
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
            Confirmed / Checked-In
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#92400E] dark:text-[#F59E0B]">
            {activeCount} Stays
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Balance Due (Active)
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#047857]">
            {formatInr(totalBalanceDue)}
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Recent Bookings
          </span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#B45309] dark:text-[#FBBF24]">
            {allBookings.length} Total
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

      <WalkInBookingForm rooms={activeRooms} bookedBlocks={tapeBlocks} />

      <DashboardBookingsClient
        initialBookings={allBookings.map((b): DashboardBookingRow => {
          const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
          return {
            id: b.id,
            booking_code: b.booking_code,
            guest_name: b.guest_name,
            guest_phone: b.guest_phone,
            check_in_date: b.check_in_date,
            check_out_date: b.check_out_date,
            status: b.status,
            source: b.source,
            room_id: b.room_id,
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

      <DashboardInventorySection
        homestayId={homestay?.id ?? ""}
        rooms={allRooms}
        menuItems={allMenuItems}
      />
    </div>
  );
}
