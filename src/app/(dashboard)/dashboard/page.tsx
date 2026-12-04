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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Homestay Operations
        </h1>
        <p className="text-sm text-stone-600">
          Create walk-in or phone reservations and monitor live bookings.
        </p>
      </div>

      <WalkInBookingForm rooms={rooms ?? []} />

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-900">
          Recent &amp; Upcoming Bookings
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="py-2 pr-4">Code</th>
                <th className="py-2 pr-4">Guest</th>
                <th className="py-2 pr-4">Room</th>
                <th className="py-2 pr-4">Dates</th>
                <th className="py-2 pr-4">Source</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(bookings ?? []).map((b) => {
                const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
                return (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs">
                      {b.booking_code}
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-stone-900">
                        {b.guest_name}
                      </div>
                      <div className="text-xs text-stone-500">
                        {b.guest_phone}
                      </div>
                    </td>
                    <td className="py-2.5 pr-4">
                      {room ? `${room.room_number} (${room.name})` : "—"}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {formatDateDDMMYYYY(b.check_in_date)} &rarr;{" "}
                      {formatDateDDMMYYYY(b.check_out_date)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">{b.source}</td>
                    <td className="py-2.5 pr-4">
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-xs font-medium">
                        {b.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatInr(b.final_balance_paise)}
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
