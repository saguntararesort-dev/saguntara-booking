"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";
import { getOfflineDb, type OfflineBookingRecord } from "@/lib/offline/db";
import PinDeleteModal from "./PinDeleteModal";

export interface DashboardBookingRow {
  id: string;
  booking_code: string;
  guest_name: string;
  guest_phone: string;
  check_in_date: string;
  check_out_date: string;
  status: string;
  source: string;
  room_id?: string;
  room_name: string;
  room_number: string;
  room_total_paise: number;
  food_total_paise: number;
  extra_charges_paise: number;
  discount_paise: number;
  advance_paid_paise: number;
  final_balance_paise: number;
  bill_status: "DRAFT" | "FINALIZED";
  updated_at?: string;
}

export default function DashboardBookingsClient({
  initialBookings,
}: {
  initialBookings: DashboardBookingRow[];
}) {
  const router = useRouter();
  const [bookings, setBookings] =
    useState<DashboardBookingRow[]>(initialBookings);
  const [pinTarget, setPinTarget] = useState<DashboardBookingRow | null>(null);

  useEffect(() => {
    setBookings(initialBookings);

    async function syncCache() {
      try {
        const db = getOfflineDb();
        if (typeof navigator !== "undefined" && navigator.onLine) {
          if (initialBookings.length > 0) {
            const records: OfflineBookingRecord[] = initialBookings.map((b) => ({
              id: b.id,
              booking_code: b.booking_code,
              guest_name: b.guest_name,
              guest_phone: b.guest_phone,
              check_in_date: b.check_in_date,
              check_out_date: b.check_out_date,
              status: b.status,
              source: b.source,
              room_id: b.room_id ?? "",
              room_name: b.room_name,
              room_number: b.room_number,
              room_total_paise: b.room_total_paise,
              food_total_paise: b.food_total_paise,
              extra_charges_paise: b.extra_charges_paise,
              discount_paise: b.discount_paise,
              advance_paid_paise: b.advance_paid_paise,
              final_balance_paise: b.final_balance_paise,
              bill_status: b.bill_status,
              updated_at: b.updated_at ?? new Date().toISOString(),
            }));
            await db.bookings.bulkPut(records);
          }
        } else {
          const cached = await db.bookings
            .orderBy("check_in_date")
            .reverse()
            .toArray();
          if (cached.length > 0) {
            setBookings(cached);
          }
        }
      } catch {
        // IndexedDB optional fallback
      }
    }

    void syncCache();
  }, [initialBookings]);

  return (
    <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm dark:border-[#292524] dark:bg-[#1C1917]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
          Upcoming &amp; Active Bookings
        </h2>
        <span className="text-xs text-[#57534E] dark:text-[#A8A29E]">
          Click Make Bill on any booking to open its 1-Tap Food &amp; Room Folio
        </span>
      </div>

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
            {bookings.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-sm text-[#57534E] dark:text-[#A8A29E]"
                >
                  No bookings yet. Create a Walk-In booking above or wait for an
                  online booking.
                </td>
              </tr>
            ) : (
              bookings.map((b) => {
                const hasDraftFood = b.food_total_paise > 0;
                const actionLabel =
                  b.bill_status === "FINALIZED"
                    ? "View Invoice"
                    : hasDraftFood
                      ? "Open Draft"
                      : "Make Bill";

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
                      {b.room_number
                        ? `Room ${b.room_number} (${b.room_name})`
                        : "—"}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs tabular-nums">
                      {formatDateDDMMYYYY(b.check_in_date)} &rarr;{" "}
                      {formatDateDDMMYYYY(b.check_out_date)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#78350F] dark:bg-[#92400E] dark:text-[#FEF3C7]">
                          {b.status}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            b.bill_status === "FINALIZED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-100 text-stone-700"
                          }`}
                        >
                          {b.bill_status}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-[#92400E] dark:text-[#F59E0B]">
                      {formatInr(b.final_balance_paise)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Link
                          href={`/dashboard/bookings/${b.id}/bill`}
                          className={`inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            b.bill_status === "FINALIZED"
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-amber-800 text-white hover:bg-amber-900"
                          }`}
                        >
                          {actionLabel}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setPinTarget(b)}
                          className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <PinDeleteModal
        open={Boolean(pinTarget)}
        title="Delete Booking / Draft"
        targetLabel={
          pinTarget ? `${pinTarget.booking_code} (${pinTarget.guest_name})` : ""
        }
        onClose={() => setPinTarget(null)}
        onConfirm={async ({ pin, reason }) => {
          if (!pinTarget) return { ok: false, error: "No booking selected" };
          const res = await fetch(
            `/api/dashboard/bookings/${pinTarget.id}/bill`,
            {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ pin, reason }),
            }
          );
          const data = await res.json();
          if (!res.ok) return { ok: false, error: data.error };
          setBookings((prev) => prev.filter((item) => item.id !== pinTarget.id));
          router.refresh();
          return { ok: true };
        }}
      />
    </section>
  );
}
