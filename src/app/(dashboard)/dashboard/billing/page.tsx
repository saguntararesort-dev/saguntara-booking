import { createClient } from "@/lib/supabase/server";
import { calculateFinalBalance } from "@/services/billing";
import { formatInr } from "@/services/pricing";

export default async function BillingPage() {
  const supabase = await createClient();

  const { data: bookings } = await supabase
    .from("bookings")
    .select(
      "id, booking_code, guest_name, check_in_date, check_out_date, status, room_total_paise, food_total_paise, discount_paise, advance_paid_paise, rooms(room_number, name), food_orders(id, item_name_snapshot, quantity, total_price_paise, meal_slot)"
    )
    .in("status", ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"])
    .order("check_in_date", { ascending: false })
    .limit(30);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Itemized Room &amp; Malvani Food Billing
        </h1>
        <p className="text-sm text-stone-600">
          Formula: <code>Final Balance = Room + Food - Discount - 50% Advance</code>
        </p>
      </div>

      <div className="space-y-4">
        {(bookings ?? []).length === 0 ? (
          <p className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
            No confirmed or checked-in bookings found.
          </p>
        ) : (
          (bookings ?? []).map((b) => {
            const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
            const foodOrders = Array.isArray(b.food_orders) ? b.food_orders : [];
            const bill = calculateFinalBalance({
              roomTotalPaise: b.room_total_paise,
              foodTotalPaise: b.food_total_paise,
              discountPaise: b.discount_paise,
              advancePaidPaise: b.advance_paid_paise,
            });

            return (
              <article
                key={b.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <h2 className="font-semibold text-stone-900">
                      {b.guest_name}{" "}
                      <span className="ml-2 font-mono text-xs text-stone-500">
                        {b.booking_code}
                      </span>
                    </h2>
                    <p className="text-xs text-stone-500">
                      Room {room?.room_number ?? "—"} ({room?.name ?? "—"}) &middot;{" "}
                      {b.check_in_date} &rarr; {b.check_out_date}
                    </p>
                  </div>
                  <span className="rounded bg-stone-100 px-2.5 py-1 text-xs font-semibold">
                    {b.status}
                  </span>
                </div>

                {foodOrders.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold uppercase text-stone-500">
                      Malvani Food Orders
                    </p>
                    <ul className="mt-1 space-y-1 text-sm text-stone-700">
                      {foodOrders.map((fo) => (
                        <li key={fo.id} className="flex justify-between">
                          <span>
                            {fo.item_name_snapshot} &times; {fo.quantity} (
                            {fo.meal_slot})
                          </span>
                          <span>{formatInr(fo.total_price_paise)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-stone-100 pt-3 text-sm sm:grid-cols-5">
                  <div>
                    <dt className="text-xs text-stone-500">Room Total</dt>
                    <dd className="font-medium">
                      {formatInr(bill.roomTotalPaise)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Malvani Food</dt>
                    <dd className="font-medium">
                      {formatInr(bill.foodTotalPaise)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Discount</dt>
                    <dd className="font-medium">
                      -{formatInr(bill.discountPaise)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Advance Paid</dt>
                    <dd className="font-medium text-emerald-700">
                      -{formatInr(bill.advancePaidPaise)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Final Balance Due</dt>
                    <dd className="text-base font-bold text-amber-900">
                      {formatInr(bill.finalBalancePaise)}
                    </dd>
                  </div>
                </dl>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
