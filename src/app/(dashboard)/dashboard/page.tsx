import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import WalkInBookingForm from "@/components/dashboard/WalkInBookingForm";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";

export default async function DashboardPage() {
  const supabase = await createClient();

  const [{ data: rooms }, { data: bookings }] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, name, room_number, category, base_rate_paise")
      .eq("is_active", true)
      .order("room_number", { ascending: true }),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, source, room_total_paise, food_total_paise, advance_paid_paise, final_balance_paise, rooms(room_number, name)"
      )
      .order("check_in_date", { ascending: false })
      .limit(25),
  ]);

  const allRooms = rooms ?? [];
  const allBookings = bookings ?? [];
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
            {allRooms.length} Rooms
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

      <WalkInBookingForm rooms={allRooms} />

      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm dark:border-[#292524] dark:bg-[#1C1917]">
        <h2 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
          Upcoming &amp; Active Bookings
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E5E4] bg-[#F5F5F4] text-xs uppercase text-[#57534E] dark:border-[#292524] dark:bg-[#292524] dark:text-[#A8A29E]">
              <tr>
                <th className="px-3 py-2.5">Code</th>
                <th className="px-3 py-2.5">Guest</th>
                <th className="px-3 py-2.5">Room</th>
                <th className="px-3 py-2.5">Dates (DD/MM/YYYY)</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Balance Due</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4] dark:divide-[#292524]">
              {allBookings.map((b) => {
                const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
                return (
                  <tr
                    key={b.id}
                    className="hover:bg-[#F5F5F4] dark:hover:bg-[#292524]"
                  >
                    <td className="px-3 py-3 font-mono text-xs">
                      {b.booking_code}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                        {b.guest_name}
                      </div>
                      <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                        {b.guest_phone}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {room ? `Room ${room.room_number} (${room.name})` : "—"}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs tabular-nums">
                      {formatDateDDMMYYYY(b.check_in_date)} &rarr;{" "}
                      {formatDateDDMMYYYY(b.check_out_date)}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#78350F] dark:bg-[#92400E] dark:text-[#FEF3C7]">
                        {b.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-[#92400E] dark:text-[#F59E0B]">
                      {formatInr(b.final_balance_paise)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link
                        href="/dashboard/billing"
                        className="rounded-lg bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#78350F] hover:bg-[#FDE68A] dark:bg-[#92400E] dark:text-[#FEF3C7]"
                      >
                        Open POS
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
