import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";

export const dynamic = "force-dynamic";

export default async function CustomerLedgerPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  const supabase = await createClient();

  const { data: customer } = await supabase
    .from("customers")
    .select("*")
    .eq("id", customerId)
    .maybeSingle();

  if (!customer) {
    notFound();
  }

  const [{ data: bookings }, { data: invoices }] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, booking_code, check_in_date, check_out_date, status, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, created_at, rooms(room_number, name)"
      )
      .or(`customer_id.eq.${customerId},guest_phone.eq.${customer.phone}`)
      .eq("is_archived", false)
      .order("check_in_date", { ascending: false }),
    supabase
      .from("invoices")
      .select("id, booking_id, invoice_number, template_id, status, finalized_at, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false }),
  ]);

  const bookingList = bookings ?? [];
  const invoiceList = invoices ?? [];

  const totalBilledPaise = bookingList.reduce(
    (sum, b) =>
      sum +
      b.room_total_paise +
      b.food_total_paise +
      (b.extra_charges_paise ?? 0) -
      b.discount_paise,
    0
  );
  const totalPendingPaise = bookingList.reduce(
    (sum, b) => sum + (b.final_balance_paise ?? 0),
    0
  );
  const totalPaidPaise = Math.max(0, totalBilledPaise - totalPendingPaise);

  const cleanPhone = customer.phone.replace(/[^0-9]/g, "");
  const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard"
            className="text-xs font-semibold text-amber-800 hover:underline dark:text-[#F59E0B]"
          >
            &larr; Back to Operations
          </Link>
          <h1 className="mt-1 font-headline text-2xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
            {customer.full_name}
          </h1>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            Phone: <span className="font-mono">{customer.phone}</span>
            {customer.address ? ` · ${customer.address}` : ""}
            {customer.id_type && customer.id_number
              ? ` · ${customer.id_type}: ${customer.id_number}`
              : ""}
          </p>
        </div>

        <a
          href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
            `Namaste ${customer.full_name}! Here is your Saguntara Beach Homestay account summary. Total Billed: ${formatInr(totalBilledPaise)}, Paid: ${formatInr(totalPaidPaise)}, Pending Balance: ${formatInr(totalPendingPaise)}.`
          )}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
        >
          WhatsApp Party Summary
        </a>
      </div>

      {/* Party Ledger KPIs */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Total Stays
          </span>
          <span className="mt-1 block font-mono text-2xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
            {bookingList.length}
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Total Billed
          </span>
          <span className="mt-1 block font-mono text-2xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
            {formatInr(totalBilledPaise)}
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Total Paid
          </span>
          <span className="mt-1 block font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatInr(totalPaidPaise)}
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Pending Balance
          </span>
          <span className="mt-1 block font-mono text-2xl font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
            {formatInr(totalPendingPaise)}
          </span>
        </article>
      </section>

      {/* Bookings Ledger */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
        <h2 className="text-base font-bold text-[#1C1917] dark:text-[#F5F5F4]">
          Past &amp; Active Bookings
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E5E4] bg-[#F5F5F4] text-xs uppercase text-[#57534E] dark:border-[#292524] dark:bg-[#292524] dark:text-[#A8A29E]">
              <tr>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Room</th>
                <th className="px-3 py-2">Dates</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-right">Balance</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4] dark:divide-[#292524]">
              {bookingList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-stone-500">
                    No bookings recorded for this party yet.
                  </td>
                </tr>
              ) : (
                bookingList.map((b) => {
                  const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
                  const gross =
                    b.room_total_paise +
                    b.food_total_paise +
                    (b.extra_charges_paise ?? 0) -
                    b.discount_paise;
                  return (
                    <tr key={b.id}>
                      <td className="px-3 py-2.5 font-mono text-xs font-semibold">
                        {b.booking_code}
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {room ? `Room ${room.room_number} (${room.name})` : "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs">
                        {formatDateDDMMYYYY(b.check_in_date)} &rarr;{" "}
                        {formatDateDDMMYYYY(b.check_out_date)}
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900 dark:bg-[#292524] dark:text-[#F59E0B]">
                          {b.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs">
                        {formatInr(gross)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-[#92400E] dark:text-[#F59E0B]">
                        {formatInr(b.final_balance_paise)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Link
                          href={`/dashboard/bookings/${b.id}/bill`}
                          className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-900"
                        >
                          {b.bill_status === "FINALIZED" ? "View Bill" : "Make Bill"}
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Saved Invoices */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
        <h2 className="text-base font-bold text-[#1C1917] dark:text-[#F5F5F4]">
          Saved Invoices ({invoiceList.length})
        </h2>
        <div className="mt-3 space-y-2">
          {invoiceList.length === 0 ? (
            <p className="text-xs text-stone-500">
              No invoices generated for this party yet.
            </p>
          ) : (
            invoiceList.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 px-4 py-3 text-xs dark:border-[#292524]"
              >
                <div>
                  <span className="font-mono font-bold text-stone-900 dark:text-[#F5F5F4]">
                    #{inv.invoice_number}
                  </span>
                  <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-700 dark:bg-[#292524] dark:text-[#A8A29E]">
                    {inv.status}
                  </span>
                  <span className="ml-2 text-stone-500 dark:text-[#A8A29E]">
                    {formatDateDDMMYYYY(inv.created_at.slice(0, 10))}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/dashboard/bookings/${inv.booking_id}/bill`}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white hover:bg-slate-800"
                  >
                    Open / Re-print
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
