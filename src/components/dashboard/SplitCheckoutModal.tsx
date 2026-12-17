"use client";

import { useMemo, useState } from "react";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";
import type { DraftBillItem } from "@/lib/offline/db";
import {
  calculateSplitCheckoutTotals,
  type CleanCustomerInvoice,
  type InvoiceTemplateId,
  type RoomChargeLine,
} from "@/services/pos";

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export default function SplitCheckoutModal({
  bookingId,
  checkInDate,
  checkOutDate,
  activeRooms,
  items,
  templateId,
  onClose,
  onSuccess,
}: {
  bookingId: string;
  checkInDate: string;
  checkOutDate: string;
  activeRooms: RoomChargeLine[];
  items: DraftBillItem[];
  templateId: InvoiceTemplateId;
  onClose: () => void;
  onSuccess: (splitInvoice: CleanCustomerInvoice) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(() =>
    activeRooms[0]?.bookingRoomId ? [activeRooms[0].bookingRoomId] : []
  );
  const [actualCheckOutDate, setActualCheckOutDate] = useState<string>(() => {
    const today = new Date().toISOString().slice(0, 10);
    const minOut = addDaysIso(checkInDate, 1);
    if (today > checkInDate && today <= checkOutDate) return today;
    return minOut <= checkOutDate ? minOut : checkOutDate;
  });

  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [splitPercent, setSplitPercent] = useState<string>("0");
  const [paymentMode, setPaymentMode] = useState<"CASH" | "UPI_QR">("CASH");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const departingRooms = useMemo(
    () =>
      activeRooms.filter(
        (r) => r.bookingRoomId && selectedRoomIds.includes(r.bookingRoomId)
      ),
    [activeRooms, selectedRoomIds]
  );

  const assignedFoodPaise = useMemo(
    () =>
      items
        .filter((it) => it.orderId && selectedOrderIds.includes(it.orderId))
        .reduce(
          (sum, it) =>
            sum +
            (it.isCookingService && it.weightKg && it.weightKg > 0
              ? Math.round(it.weightKg * it.unitPricePaise)
              : it.quantity * it.unitPricePaise),
          0
        ),
    [items, selectedOrderIds]
  );

  const remainingFoodPaise = useMemo(
    () =>
      items
        .filter((it) => !it.orderId || !selectedOrderIds.includes(it.orderId))
        .reduce(
          (sum, it) =>
            sum +
            (it.isCookingService && it.weightKg && it.weightKg > 0
              ? Math.round(it.weightKg * it.unitPricePaise)
              : it.quantity * it.unitPricePaise),
          0
        ),
    [items, selectedOrderIds]
  );

  const pct = Math.min(100, Math.max(0, Number(splitPercent) || 0));
  const sharedFoodSplitPaise = Math.round((remainingFoodPaise * pct) / 100);

  const previewTotals = useMemo(
    () =>
      calculateSplitCheckoutTotals({
        departingRooms: departingRooms.map((r) => ({
          nightlyRatePaise: r.nightlyRatePaise,
          checkInDate,
        })),
        actualCheckOutDate,
        assignedFoodTotalPaise: assignedFoodPaise,
        sharedFoodSplitPaise,
      }),
    [
      departingRooms,
      checkInDate,
      actualCheckOutDate,
      assignedFoodPaise,
      sharedFoodSplitPaise,
    ]
  );

  function toggleRoom(brId: string) {
    setSelectedRoomIds((prev) =>
      prev.includes(brId) ? prev.filter((id) => id !== brId) : [...prev, brId]
    );
  }

  function toggleOrder(orderId: string) {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId)
        ? prev.filter((id) => id !== orderId)
        : [...prev, orderId]
    );
  }

  async function handleConfirmSplit() {
    setError(null);
    if (selectedRoomIds.length === 0) {
      setError("Select at least one room checking out early.");
      return;
    }
    if (selectedRoomIds.length >= activeRooms.length) {
      setError(
        "At least 1 room must remain on the main booking. Use standard Check-Out if all rooms are leaving."
      );
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(
        `/api/dashboard/bookings/${bookingId}/split-checkout`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            departingBookingRoomIds: selectedRoomIds,
            actualCheckOutDate,
            assignedOrderIds: selectedOrderIds,
            sharedFoodSplitPaise,
            paymentMode,
            templateId,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to execute split checkout");
        return;
      }
      onSuccess(data.splitInvoice);
    } catch {
      setError("Network error during split checkout.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 print:hidden"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-6 text-stone-900 shadow-2xl dark:bg-[#1C1917] dark:text-[#F5F5F4]"
      >
        <div className="flex items-center justify-between border-b border-stone-200 pb-3 dark:border-[#292524]">
          <div>
            <h3 className="font-headline text-lg font-bold">
              Split Bill / Partial Early Checkout
            </h3>
            <p className="text-xs text-stone-500 dark:text-[#A8A29E]">
              Settle departing room(s) and free them on the calendar without closing the group stay.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold"
          >
            Close
          </button>
        </div>

        {/* 2-Step Pills */}
        <div className="flex gap-2 rounded-xl bg-stone-100 p-1 text-xs font-semibold dark:bg-[#141210]">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex-1 rounded-lg py-1.5 ${
              step === 1
                ? "bg-white text-[#92400E] shadow-xs dark:bg-[#1C1917] dark:text-[#F59E0B]"
                : "text-stone-500"
            }`}
          >
            1. Departing Room(s) &amp; Date
          </button>
          <button
            type="button"
            onClick={() => setStep(2)}
            className={`flex-1 rounded-lg py-1.5 ${
              step === 2
                ? "bg-white text-[#92400E] shadow-xs dark:bg-[#1C1917] dark:text-[#F59E0B]"
                : "text-stone-500"
            }`}
          >
            2. Food Assignment &amp; Settle
          </button>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase text-stone-600 dark:text-[#A8A29E]">
                Select Room(s) Checking Out Early
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeRooms.map((r) => {
                  const id = r.bookingRoomId ?? "";
                  const checked = selectedRoomIds.includes(id);
                  return (
                    <label
                      key={id}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs ${
                        checked
                          ? "border-2 border-[#92400E] bg-amber-50/70 dark:border-[#F59E0B] dark:bg-[#292524]"
                          : "border-stone-200 dark:border-[#292524]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRoom(id)}
                        />
                        <div>
                          <div className="font-bold">
                            Room {r.roomNumber} ({r.roomName})
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {formatInr(r.nightlyRatePaise)}/nt
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <label className="block text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
              Actual Early Checkout Date (DD/MM/YYYY)
              <DateInputDDMMYYYY
                ariaLabel="Actual early checkout date"
                min={addDaysIso(checkInDate, 1)}
                max={checkOutDate}
                value={actualCheckOutDate}
                onChange={(val) => setActualCheckOutDate(val)}
                className="mt-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
            </label>

            <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
              <span>
                Prorated Stay: {previewTotals.actualNights} night
                {previewTotals.actualNights > 1 ? "s" : ""} (
                {formatDateDDMMYYYY(checkInDate)} &rarr;{" "}
                {formatDateDDMMYYYY(actualCheckOutDate)})
              </span>
              <strong className="font-mono">
                {formatInr(previewTotals.departingRoomTotalPaise)}
              </strong>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-xl bg-[#92400E] px-4 py-2 text-xs font-bold text-white"
              >
                Next: Assign Food Items &rarr;
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase text-stone-600 dark:text-[#A8A29E]">
                Assign Date-Wise Food / Beverage Items (Optional)
              </span>
              {items.filter((it) => Boolean(it.orderId)).length === 0 ? (
                <p className="rounded-xl border border-dashed border-stone-300 p-3 text-center text-xs text-stone-500">
                  No saved food orders on this booking (Save Draft first if you just added items).
                </p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {items.map((it, idx) => {
                    if (!it.orderId) return null;
                    const oid = it.orderId;
                    const checked = selectedOrderIds.includes(oid);
                    const lineTotal =
                      it.isCookingService && it.weightKg && it.weightKg > 0
                        ? Math.round(it.weightKg * it.unitPricePaise)
                        : it.quantity * it.unitPricePaise;
                    return (
                      <label
                        key={`${oid}-${idx}`}
                        className="flex cursor-pointer items-center justify-between rounded-lg border border-stone-200 px-3 py-2 text-xs dark:border-[#292524]"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOrder(oid)}
                          />
                          <span>
                            {it.itemName} &times;{it.quantity}
                          </span>
                          <span className="font-mono text-[10px] text-stone-500">
                            ({formatDateDDMMYYYY(it.orderDate ?? checkInDate)})
                          </span>
                        </div>
                        <span className="font-mono font-semibold">
                          {formatInr(lineTotal)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Shared Remaining Food Split (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={splitPercent}
                  onChange={(e) => setSplitPercent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-1.5 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Settlement Mode
                <select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(e.target.value as "CASH" | "UPI_QR")
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                >
                  <option value="CASH">Cash Paid</option>
                  <option value="UPI_QR">UPI QR Paid</option>
                </select>
              </label>
            </div>

            <div className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
              <div className="flex justify-between">
                <span>Departing Room(s) ({previewTotals.actualNights}n)</span>
                <span className="font-mono">
                  {formatInr(previewTotals.departingRoomTotalPaise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Assigned + Shared Food</span>
                <span className="font-mono">
                  {formatInr(previewTotals.departingFoodTotalPaise)}
                </span>
              </div>
              <div className="flex justify-between border-t border-emerald-200 pt-1.5 text-sm font-bold">
                <span>Settled Split Invoice Total</span>
                <span className="font-mono">
                  {formatInr(previewTotals.departingGrandTotalPaise)}
                </span>
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
              >
                &larr; Back
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmSplit()}
                className="rounded-xl bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {busy
                  ? "Settling Split..."
                  : "Settle Split Invoice & Free Room"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
