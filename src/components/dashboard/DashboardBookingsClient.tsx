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
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [advanceTarget, setAdvanceTarget] =
    useState<DashboardBookingRow | null>(null);
  const [advAmountRupees, setAdvAmountRupees] = useState("0");
  const [advMode, setAdvMode] = useState<"UPI_QR" | "CASH" | "BANK_TRANSFER">(
    "UPI_QR"
  );
  const [advUtr, setAdvUtr] = useState("");
  const [advBusy, setAdvBusy] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  async function handleStatusAction(
    bookingId: string,
    action: "CONVERT_DIRECT_CHECKIN" | "CHECK_OUT"
  ) {
    setStatusBusyId(bookingId);
    try {
      const res = await fetch(`/api/dashboard/bookings/${bookingId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        const data = await res.json();
        setBookings((prev) =>
          prev.map((item) =>
            item.id === bookingId ? { ...item, status: data.status } : item
          )
        );
        router.refresh();
      }
    } finally {
      setStatusBusyId(null);
    }
  }

  const uniqueRooms = Array.from(
    new Set(bookings.map((b) => b.room_number).filter(Boolean))
  );

  const filteredBookings = bookings.filter((b) => {
    if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
    if (roomFilter !== "ALL" && b.room_number !== roomFilter) return false;
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      b.guest_name.toLowerCase().includes(q) ||
      b.guest_phone.toLowerCase().includes(q) ||
      b.booking_code.toLowerCase().includes(q)
    );
  });

  function buildWhatsAppUrl(b: DashboardBookingRow) {
    const cleanPhone = b.guest_phone.replace(/[^0-9]/g, "");
    const phoneWithCountry =
      cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg =
      `Namaste ${b.guest_name}! Saguntara Homestay Booking ${b.booking_code} ` +
      `(Room ${b.room_number} ${b.room_name}, ${formatDateDDMMYYYY(b.check_in_date)} to ${formatDateDDMMYYYY(b.check_out_date)}). ` +
      `Status: ${b.status}. Advance Paid: ${formatInr(b.advance_paid_paise)}. Balance Due: ${formatInr(b.final_balance_paise)}.`;
    return `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(msg)}`;
  }

  async function submitManualAdvance(e: React.FormEvent) {
    e.preventDefault();
    if (!advanceTarget) return;
    setAdvBusy(true);
    try {
      const res = await fetch(
        `/api/dashboard/bookings/${advanceTarget.id}/advance`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amountPaise: Math.max(
              100,
              Math.round((Number(advAmountRupees) || 0) * 100)
            ),
            paymentMode: advMode,
            utrNote: advUtr.trim() || undefined,
          }),
        }
      );
      if (res.ok) {
        setAdvanceTarget(null);
        setAdvUtr("");
        router.refresh();
      }
    } finally {
      setAdvBusy(false);
    }
  }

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
          Search, collect advance, send WhatsApp, or click Make Bill
        </span>
      </div>

      {/* Quick Status Tabs */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            ["ALL", "All"],
            ["PENDING_PAYMENT", "Pending Advance"],
            ["CONFIRMED", "Confirmed"],
            ["CHECKED_IN", "Checked-In"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === key
                ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                : "bg-[#F5F5F4] text-[#57534E] hover:bg-[#E7E5E4] dark:bg-[#292524] dark:text-[#A8A29E]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Instant Search & Filters */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search by guest name, phone, or booking code..."
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING_PAYMENT">Pending Advance</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CHECKED_IN">Checked-In</option>
          <option value="CHECKED_OUT">Checked-Out</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
        >
          <option value="ALL">All Rooms</option>
          {uniqueRooms.map((rn) => (
            <option key={rn} value={rn}>
              Room #{rn}
            </option>
          ))}
        </select>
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
            {filteredBookings.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-sm text-[#57534E] dark:text-[#A8A29E]"
                >
                  No bookings match your search or filter.
                </td>
              </tr>
            ) : (
              filteredBookings.map((b) => {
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
                        {b.advance_paid_paise > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Adv Paid: {formatInr(b.advance_paid_paise)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-[#92400E] dark:text-[#F59E0B]">
                      {formatInr(b.final_balance_paise)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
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
                        <a
                          href={buildWhatsAppUrl(b)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          WhatsApp
                        </a>
                        {b.status === "PENDING_PAYMENT" && (
                          <button
                            type="button"
                            disabled={statusBusyId === b.id}
                            onClick={() =>
                              handleStatusAction(b.id, "CONVERT_DIRECT_CHECKIN")
                            }
                            className="rounded-lg bg-purple-50 px-2.5 py-1.5 text-xs font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                          >
                            {statusBusyId === b.id
                              ? "..."
                              : "Direct Check-In"}
                          </button>
                        )}
                        {(b.status === "CONFIRMED" || b.status === "CHECKED_IN") &&
                          (b.bill_status === "FINALIZED" ||
                            b.final_balance_paise === 0) && (
                            <button
                              type="button"
                              disabled={statusBusyId === b.id}
                              onClick={() =>
                                handleStatusAction(b.id, "CHECK_OUT")
                              }
                              className="rounded-lg bg-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-300 disabled:opacity-50"
                            >
                              {statusBusyId === b.id ? "..." : "Check-Out"}
                            </button>
                          )}
                        {b.status === "PENDING_PAYMENT" &&
                          b.advance_paid_paise <= 0 &&
                          b.bill_status !== "FINALIZED" && (
                            <button
                              type="button"
                              onClick={() => {
                                setAdvanceTarget(b);
                                setAdvAmountRupees(
                                  String(
                                    Math.round(
                                      (b.room_total_paise * 0.5) / 100
                                    ) || 500
                                  )
                                );
                              }}
                              className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                            >
                              Collect Advance
                            </button>
                          )}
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
      {/* Manual UPI QR / Cash Advance Collected Modal */}
      {advanceTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setAdvanceTarget(null)}
        >
          <form
            onSubmit={submitManualAdvance}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-stone-900">
              Mark Advance Collected (Manual)
            </h3>
            <p className="text-xs text-stone-600">
              {advanceTarget.booking_code} &middot; {advanceTarget.guest_name}
            </p>
            <label className="block text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
              <div className="flex items-center justify-between">
                <span>Amount Received (INR)</span>
                <button
                  type="button"
                  onClick={() =>
                    setAdvAmountRupees(
                      String(
                        Math.round(
                          (advanceTarget.room_total_paise * 0.5) / 100
                        ) || 500
                      )
                    )
                  }
                  className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-200 dark:bg-[#292524] dark:text-[#F59E0B]"
                >
                  Use 50% (
                  {formatInr(
                    Math.round(advanceTarget.room_total_paise * 0.5)
                  )}
                  )
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                required
                value={advAmountRupees}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) =>
                  setAdvAmountRupees(e.target.value.replace(/[^0-9]/g, ""))
                }
                placeholder="Enter exact advance amount"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
              />
              <span className="mt-1 block text-[11px] text-stone-500 dark:text-[#A8A29E]">
                Stay Total: {formatInr(advanceTarget.room_total_paise)} &middot; You can enter 50% or any exact/lesser amount received.
              </span>
            </label>
            <label className="block text-xs font-medium text-stone-700">
              Payment Mode
              <select
                value={advMode}
                onChange={(e) =>
                  setAdvMode(
                    e.target.value as "UPI_QR" | "CASH" | "BANK_TRANSFER"
                  )
                }
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              >
                <option value="UPI_QR">UPI QR</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-stone-700">
              UTR / Reference Note (optional)
              <input
                type="text"
                placeholder="e.g. GPay UTR 4321..."
                value={advUtr}
                onChange={(e) => setAdvUtr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdvanceTarget(null)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={advBusy}
                className="rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white"
              >
                {advBusy ? "Saving..." : "Confirm Booking"}
              </button>
            </div>
          </form>
        </div>
      )}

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
