"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateDDMMYYYY } from "@/lib/date";
import { calculateFinalBalance } from "@/services/billing";
import { formatInr } from "@/services/pricing";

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
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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
                className="flex justify-between text-xs text-stone-600 dark:text-stone-300"
              >
                <span>
                  {fo.item_name_snapshot} &times; {fo.quantity} ({fo.meal_slot})
                </span>
                <span>{formatInr(fo.total_price_paise)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-stone-100 pt-2 dark:border-stone-800">
              <span>Food &amp; Services Subtotal</span>
              <span className="font-semibold">
                {formatInr(bill.foodTotalPaise)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Discount (INR)</span>
              <input
                type="number"
                min={0}
                value={discountRupees}
                onChange={(e) => setDiscountRupees(e.target.value)}
                className="w-24 rounded-lg border border-stone-300 px-2 py-1 text-right text-xs dark:border-stone-700 dark:bg-stone-800"
              />
            </div>
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>50% Advance Paid</span>
              <span className="font-semibold">
                -{formatInr(bill.advancePaidPaise)}
              </span>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-3 text-lg font-extrabold text-amber-900 dark:border-stone-700 dark:text-amber-400">
              <span>Final Balance Due</span>
              <span>{formatInr(bill.finalBalancePaise)}</span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-100 dark:hover:bg-stone-800"
            >
              Print Receipt
            </button>
            <button
              type="button"
              disabled={busyId === "checkout"}
              onClick={completeCheckout}
              className="rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {busyId === "checkout" ? "Closing..." : "Mark Checked-Out"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
