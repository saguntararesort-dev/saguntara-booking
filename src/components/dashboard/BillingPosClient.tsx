"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateDDMMYYYY } from "@/lib/date";
import { calculateFinalBalance } from "@/services/billing";
import { calculateOnlineGrossUp } from "@/services/folio";
import { formatInr } from "@/services/pricing";
import CustomerSelect, { type CustomerOption } from "./CustomerSelect";

export interface PosBooking {
  id: string;
  booking_code: string;
  guest_name: string;
  check_in_date: string;
  check_out_date: string;
  status: string;
  room_total_paise: number;
  food_total_paise: number;
  discount_paise: number;
  advance_paid_paise: number;
  roomLabel: string;
  foodOrders: {
    id: string;
    item_name_snapshot: string;
    quantity: number;
    total_price_paise: number;
    meal_slot: string;
  }[];
}

export interface PosMenuItem {
  id: string;
  name_en: string;
  category: string;
  price_paise: number;
}

export default function BillingPosClient({
  bookings,
  menuItems,
}: {
  bookings: PosBooking[];
  menuItems: PosMenuItem[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(bookings[0]?.id ?? "");
  const [mealSlot, setMealSlot] = useState<"BREAKFAST" | "LUNCH" | "DINNER">(
    "LUNCH"
  );
  const [discountRupees, setDiscountRupees] = useState("0");
  const [customItemName, setCustomItemName] = useState("");
  const [customItemRupees, setCustomItemRupees] = useState("");
  const [editingTotals, setEditingTotals] = useState(false);
  const [editRoomRupees, setEditRoomRupees] = useState("");
  const [editAdvanceRupees, setEditAdvanceRupees] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [partyFilter, setPartyFilter] = useState<CustomerOption | null>(null);

  const activeBooking = bookings.find((b) => b.id === selectedId) ?? bookings[0];

  async function addItemToBill(menuItemId: string, itemName: string) {
    if (!activeBooking) return;
    setBusyId(menuItemId);
    setFeedback(null);
    try {
      const res = await fetch("/api/dashboard/billing/add-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          menuItemId,
          quantity: 1,
          mealSlot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Unable to add item");
      } else {
        setFeedback(`Added ${itemName} to ${activeBooking.guest_name}'s bill!`);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function addCustomCharge(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBooking || !customItemName) return;
    setBusyId("custom");
    try {
      const res = await fetch("/api/dashboard/billing/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          itemName: customItemName,
          unitPricePaise: Math.max(0, Math.round(Number(customItemRupees || 0) * 100)),
          quantity: 1,
          mealSlot,
        }),
      });
      if (res.ok) {
        setFeedback(`Added "${customItemName}" to bill!`);
        setCustomItemName("");
        setCustomItemRupees("");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function removeLineItem(orderId: string) {
    if (!activeBooking) return;
    setBusyId(orderId);
    try {
      const res = await fetch("/api/dashboard/billing/manage", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: activeBooking.id, orderId }),
      });
      if (res.ok) {
        setFeedback("Item removed from bill.");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function saveBillEdits() {
    if (!activeBooking) return;
    setBusyId("edit-bill");
    try {
      const res = await fetch("/api/dashboard/billing/manage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          roomTotalPaise: Math.max(0, Math.round(Number(editRoomRupees || 0) * 100)),
          discountPaise: Math.max(0, Math.round(Number(discountRupees || 0) * 100)),
          advancePaidPaise: Math.max(0, Math.round(Number(editAdvanceRupees || 0) * 100)),
        }),
      });
      if (res.ok) {
        setFeedback("Bill totals updated!");
        setEditingTotals(false);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function settleFolio(mode: "CASH" | "RAZORPAY_ONLINE") {
    if (!activeBooking || bill.finalBalancePaise <= 0) return;
    setBusyId(`settle-${mode}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/dashboard/billing/settle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          mode,
          baseAmountPaise: bill.finalBalancePaise,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(
          mode === "CASH"
            ? `Cash payment of ${formatInr(bill.finalBalancePaise)} recorded & Folio settled!`
            : `Online settlement of ${formatInr(data.payment.grossAmountPaise)} (incl. 2.36% fee) recorded!`
        );
        router.refresh();
      } else {
        setFeedback(data.error ?? "Settlement failed.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function completeCheckout() {
    if (!activeBooking) return;
    setBusyId("checkout");
    setFeedback(null);
    try {
      const res = await fetch("/api/dashboard/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          discountPaise: Math.max(0, Math.round(Number(discountRupees || 0) * 100)),
        }),
      });
      if (res.ok) {
        setFeedback(`Checked out ${activeBooking.guest_name}!`);
        router.refresh();
      } else {
        setFeedback("Checkout failed.");
      }
    } finally {
      setBusyId(null);
    }
  }

  if (bookings.length === 0) {
    return (
      <p className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
        No active or confirmed bookings yet. Create a Walk-In or Online booking
        first.
      </p>
    );
  }

  const bill = calculateFinalBalance({
    roomTotalPaise: activeBooking.room_total_paise,
    foodTotalPaise: activeBooking.food_total_paise,
    discountPaise: Math.max(
      activeBooking.discount_paise,
      Math.round(Number(discountRupees || 0) * 100)
    ),
    advancePaidPaise: activeBooking.advance_paid_paise,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm print:hidden dark:border-stone-800 dark:bg-stone-900">
        <div className="min-w-[260px] flex-1">
          <CustomerSelect
            selectedCustomer={partyFilter}
            placeholder="Find party / customer ledger or active stay..."
            onSelect={(c) => {
              setPartyFilter(c);
              if (c?.activeBookingId && bookings.some((b) => b.id === c.activeBookingId)) {
                setSelectedId(c.activeBookingId);
              }
            }}
          />
        </div>
        {partyFilter && (
          <Link
            href={`/dashboard/customers/${partyFilter.id}`}
            className="rounded-xl bg-amber-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-900"
          >
            Open Party Ledger &rarr;
          </Link>
        )}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: 1-Tap Menu / Product Grid */}
      <div className="space-y-4 lg:col-span-7 print:hidden">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                1. Tap Any Dish / Item to Add to Bill
              </h2>
              <p className="text-xs text-stone-500">
                Simple 1-tap billing — prices are added automatically.
              </p>
            </div>
            <select
              value={mealSlot}
              onChange={(e) =>
                setMealSlot(
                  e.target.value as "BREAKFAST" | "LUNCH" | "DINNER"
                )
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold dark:border-stone-700 dark:bg-stone-800"
            >
              <option value="BREAKFAST">Breakfast</option>
              <option value="LUNCH">Lunch</option>
              <option value="DINNER">Dinner</option>
            </select>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {menuItems.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={busyId === item.id}
                onClick={() => addItemToBill(item.id, item.name_en)}
                className="flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50 p-4 text-left transition active:scale-95 hover:border-amber-400 hover:bg-amber-50 dark:border-stone-700 dark:bg-stone-800 dark:hover:bg-stone-700"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-400">
                    {item.category.replace("_", " ")}
                  </span>
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {item.name_en}
                  </p>
                </div>
                <span className="ml-3 rounded-xl bg-amber-800 px-3 py-1.5 text-xs font-bold text-white">
                  + {formatInr(item.price_paise)}
                </span>
              </button>
            ))}
          </div>
          {feedback && (
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
              {feedback}
            </p>
          )}

          {/* Custom Ad-Hoc Service / Item */}
          <form
            onSubmit={addCustomCharge}
            className="mt-4 flex flex-wrap gap-2 border-t border-stone-200 pt-4 dark:border-stone-700"
          >
            <input
              type="text"
              placeholder="Custom Item (e.g. Extra Bed / Scooty)"
              value={customItemName}
              onChange={(e) => setCustomItemName(e.target.value)}
              required
              className="min-w-[180px] flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs dark:border-stone-700 dark:bg-stone-800"
            />
            <input
              type="number"
              min={0}
              placeholder="Price (₹)"
              value={customItemRupees}
              onChange={(e) => setCustomItemRupees(e.target.value)}
              required
              className="w-28 rounded-xl border border-stone-300 px-3 py-2 text-xs dark:border-stone-700 dark:bg-stone-800"
            />
            <button
              type="submit"
              disabled={busyId === "custom"}
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-700 dark:bg-amber-600"
            >
              + Add Custom Charge
            </button>
          </form>
        </div>
      </div>

      {/* Right: Guest Bill Receipt */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <label className="block text-xs font-semibold uppercase text-stone-500 print:hidden">
            Select Guest / Room Bill
            <select
              value={activeBooking.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
            >
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.guest_name} ({b.booking_code}) — {b.roomLabel}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-4 border-b border-stone-100 pb-3 dark:border-stone-800">
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {activeBooking.guest_name}
            </h3>
            <p className="text-xs text-stone-500">
              {activeBooking.booking_code} &middot; {activeBooking.roomLabel}{" "}
              &middot; {formatDateDDMMYYYY(activeBooking.check_in_date)} &rarr;{" "}
              {formatDateDDMMYYYY(activeBooking.check_out_date)}
            </p>
          </div>

          <div className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span>Room Stay Total</span>
              <span className="font-semibold">
                {formatInr(bill.roomTotalPaise)}
              </span>
            </div>
            {activeBooking.foodOrders.map((fo) => (
              <div
                key={fo.id}
                className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-300"
              >
                <span>
                  {fo.item_name_snapshot} &times; {fo.quantity} ({fo.meal_slot})
                </span>
                <span className="flex items-center gap-2">
                  <span>{formatInr(fo.total_price_paise)}</span>
                  <button
                    type="button"
                    onClick={() => removeLineItem(fo.id)}
                    aria-label={`Remove ${fo.item_name_snapshot}`}
                    className="rounded px-1.5 text-red-600 hover:bg-red-50 print:hidden"
                  >
                    &times;
                  </button>
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-stone-100 pt-2 dark:border-stone-800">
              <span>Food &amp; Services Subtotal</span>
              <span className="font-semibold">
                {formatInr(bill.foodTotalPaise)}
              </span>
            </div>

            {editingTotals ? (
              <div className="space-y-2 rounded-xl bg-stone-50 p-3 text-xs dark:bg-stone-800 print:hidden">
                <label className="flex items-center justify-between">
                  Room Total (₹)
                  <input
                    type="number"
                    min={0}
                    value={editRoomRupees}
                    onChange={(e) => setEditRoomRupees(e.target.value)}
                    className="w-24 rounded border border-stone-300 px-2 py-1 text-right dark:border-stone-700 dark:bg-stone-900"
                  />
                </label>
                <label className="flex items-center justify-between">
                  Discount (₹)
                  <input
                    type="number"
                    min={0}
                    value={discountRupees}
                    onChange={(e) => setDiscountRupees(e.target.value)}
                    className="w-24 rounded border border-stone-300 px-2 py-1 text-right dark:border-stone-700 dark:bg-stone-900"
                  />
                </label>
                <label className="flex items-center justify-between">
                  Advance Paid (₹)
                  <input
                    type="number"
                    min={0}
                    value={editAdvanceRupees}
                    onChange={(e) => setEditAdvanceRupees(e.target.value)}
                    className="w-24 rounded border border-stone-300 px-2 py-1 text-right dark:border-stone-700 dark:bg-stone-900"
                  />
                </label>
                <button
                  type="button"
                  onClick={saveBillEdits}
                  className="w-full rounded-lg bg-amber-800 py-1.5 font-bold text-white"
                >
                  Save Bill Edits
                </button>
              </div>
            ) : (
              <div className="flex justify-end print:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTotals(true);
                    setEditRoomRupees(String(activeBooking.room_total_paise / 100));
                    setDiscountRupees(String(activeBooking.discount_paise / 100));
                    setEditAdvanceRupees(
                      String(activeBooking.advance_paid_paise / 100)
                    );
                  }}
                  className="text-xs font-semibold text-amber-800 underline dark:text-amber-400"
                >
                  Edit Room / Discount / Advance
                </button>
              </div>
            )}
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>50% Advance Paid</span>
              <span className="font-semibold">
                -{formatInr(bill.advancePaidPaise)}
              </span>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-3 text-lg font-extrabold text-amber-900 dark:border-stone-700 dark:text-amber-400">
              <span>Base Balance Due (Cash)</span>
              <span>{formatInr(bill.finalBalancePaise)}</span>
            </div>
            {bill.finalBalancePaise > 0 && (() => {
              const onlineGross = calculateOnlineGrossUp(bill.finalBalancePaise);
              return (
                <div className="rounded-xl bg-stone-50 p-2.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                  <div className="flex justify-between">
                    <span>Online Convenience Fee (2.36%)</span>
                    <span>+{formatInr(onlineGross.convenienceFeePaise)}</span>
                  </div>
                  <div className="mt-1 flex justify-between font-bold text-stone-900 dark:text-stone-100">
                    <span>Total Payable Online (Exact Net)</span>
                    <span>{formatInr(onlineGross.grossAmountPaise)}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 print:hidden">
            <button
              type="button"
              disabled={busyId === "settle-CASH" || bill.finalBalancePaise <= 0}
              onClick={() => settleFolio("CASH")}
              className="rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {busyId === "settle-CASH" ? "Recording..." : "Record Cash & Settle"}
            </button>
            <button
              type="button"
              disabled={
                busyId === "settle-RAZORPAY_ONLINE" ||
                bill.finalBalancePaise <= 0
              }
              onClick={() => settleFolio("RAZORPAY_ONLINE")}
              className="rounded-xl bg-amber-800 px-3 py-2.5 text-xs font-bold text-white hover:bg-amber-900 disabled:opacity-50"
            >
              {busyId === "settle-RAZORPAY_ONLINE"
                ? "Recording..."
                : "Settle Online (Gross-Up)"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-100 dark:hover:bg-stone-800"
            >
              Print PAID Bill
            </button>
            <button
              type="button"
              disabled={busyId === "checkout"}
              onClick={completeCheckout}
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-60 dark:border-stone-700 dark:text-stone-100"
            >
              {busyId === "checkout" ? "Closing..." : "Mark Checked-Out"}
            </button>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
