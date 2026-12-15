"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";

interface GuestBookingItem {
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
  final_balance_paise: number;
  refund_amount_paise: number;
  refund_status: string;
  rooms:
    | { room_number: string; name: string }
    | { room_number: string; name: string }[]
    | null;
  food_orders: Array<{
    id: string;
    item_name_snapshot: string;
    quantity: number;
    unit_price_paise: number;
    status: string;
  }>;
}

interface GuestMenuItem {
  id: string;
  name_en: string;
  name_mr: string;
  category: string;
  price_paise: number;
}

export default function MyBookingsPage() {
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [authenticated, setAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [bookings, setBookings] = useState<GuestBookingItem[]>([]);
  const [menu, setMenu] = useState<GuestMenuItem[]>([]);
  const [selectedDishId, setSelectedDishId] = useState<Record<string, string>>(
    {}
  );
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings/my");
      if (res.ok) {
        const data = await res.json();
        setAuthenticated(Boolean(data.authenticated));
        setUserEmail(data.userEmail ?? null);
        setBookings(data.bookings ?? []);
        setMenu(data.menu ?? []);
      }
    } catch {
      // Ignore network errors
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (error) {
        setMessage(error.message);
      } else {
        setOtpSent(true);
        setMessage("One-time passcode sent to your email.");
      }
    } catch {
      setMessage("Unable to send OTP. Check Supabase configuration.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: "email",
      });
      if (error) {
        setMessage(error.message);
      } else {
        setMessage("Verified! Loading your bookings...");
        await loadBookings();
      }
    } catch {
      setMessage("Unable to verify OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePreOrderDish(booking: GuestBookingItem) {
    const menuItemId = selectedDishId[booking.id] || menu[0]?.id;
    if (!menuItemId) return;
    setActionMsg(null);
    const res = await fetch("/api/food-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId: booking.id,
        menuItemId,
        quantity: 1,
        mealSlot: "LUNCH",
        scheduledFor: `${booking.check_in_date}T13:00:00+05:30`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error ?? "Unable to pre-order meal");
    } else {
      setActionMsg("Malvani pre-order added to your stay folio!");
      await loadBookings();
    }
  }

  async function handleCancelBooking(bookingId: string) {
    if (!window.confirm("Are you sure you want to cancel this booking?")) {
      return;
    }
    setActionMsg(null);
    const res = await fetch("/api/bookings/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error ?? "Unable to cancel booking");
    } else {
      setActionMsg(
        `Booking cancelled. ${data.refund?.reason ?? "Refund status updated."}`
      );
      await loadBookings();
    }
  }

  if (authenticated) {
    return (
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              My Bookings &amp; Malvani Pre-Orders
            </h1>
            <p className="text-xs text-stone-600">
              Signed in as {userEmail ?? "Guest"} · Standard meals require 15h
              advance notice; custom requests 24h.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 print:hidden"
          >
            Print / Save PDF Receipt
          </button>
        </div>

        {actionMsg && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-950">
            {actionMsg}
          </p>
        )}

        {bookings.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
            No bookings found for this email yet.
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => {
              const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
              return (
                <article
                  key={b.id}
                  className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3">
                    <div>
                      <span className="font-mono text-xs font-semibold text-amber-800">
                        {b.booking_code}
                      </span>
                      <h2 className="text-lg font-bold text-stone-900">
                        {room
                          ? `Room #${room.room_number} — ${room.name}`
                          : "Saguntara Stay"}
                      </h2>
                      <p className="text-xs text-stone-500">
                        {formatDateDDMMYYYY(b.check_in_date)} &rarr;{" "}
                        {formatDateDDMMYYYY(b.check_out_date)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                        {b.status}
                      </span>
                      {b.refund_status !== "NONE" && (
                        <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">
                          Refund: {b.refund_status} (
                          {formatInr(b.refund_amount_paise)})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div>
                      <span className="block text-stone-500">Room Total</span>
                      <strong className="font-mono">
                        {formatInr(b.room_total_paise)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-stone-500">Food Total</span>
                      <strong className="font-mono">
                        {formatInr(b.food_total_paise)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-stone-500">Advance Paid</span>
                      <strong className="font-mono text-emerald-700">
                        {formatInr(b.advance_paid_paise)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-stone-500">Balance Due</span>
                      <strong className="font-mono text-amber-900">
                        {formatInr(b.final_balance_paise)}
                      </strong>
                    </div>
                  </div>

                  {b.food_orders && b.food_orders.length > 0 && (
                    <div className="rounded-xl bg-stone-50 p-3 text-xs">
                      <p className="font-semibold text-stone-700">
                        Pre-Ordered Meals:
                      </p>
                      <ul className="mt-1 space-y-0.5 text-stone-600">
                        {b.food_orders.map((fo) => (
                          <li key={fo.id}>
                            {fo.quantity}&times; {fo.item_name_snapshot} (
                            {formatInr(fo.unit_price_paise * fo.quantity)})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {b.status === "CONFIRMED" && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3 print:hidden">
                      {menu.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={selectedDishId[b.id] ?? menu[0].id}
                            onChange={(e) =>
                              setSelectedDishId((prev) => ({
                                ...prev,
                                [b.id]: e.target.value,
                              }))
                            }
                            className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                          >
                            {menu.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name_en} ({formatInr(m.price_paise)})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handlePreOrderDish(b)}
                            className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900"
                          >
                            + Add Pre-Order Meal
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleCancelBooking(b.id)}
                        className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Cancel Booking
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-bold text-stone-900">
        Guest Portal — My Bookings
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        Sign in with a one-time passcode (OTP) to view your confirmed stays,
        50% advance receipts, and pre-order Malvani meals (15h standard / 24h
        custom).
      </p>

      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <label className="block text-sm font-medium text-stone-700">
              Email Address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="guest@example.com"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-amber-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Send OTP Passcode"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <label className="block text-sm font-medium text-stone-700">
              Enter 6-digit OTP sent to {email}
              <input
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-amber-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & View Bookings"}
            </button>
          </form>
        )}

        {message && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
