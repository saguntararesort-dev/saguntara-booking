"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatInr } from "@/services/pricing";

interface RoomOption {
  id: string;
  name: string;
  room_number: string;
  category: "AC" | "NON_AC";
  base_rate_paise: number;
}

export interface BookedBlockLite {
  roomId: string;
  checkInDate: string;
  checkOutDate: string;
  status: string;
}

export default function WalkInBookingForm({
  rooms,
  bookedBlocks = [],
}: {
  rooms: RoomOption[];
  bookedBlocks?: BookedBlockLite[];
}) {
  const router = useRouter();
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(
    rooms[0]?.id ? [rooms[0].id] : []
  );
  const [source, setSource] = useState<"WALK_IN" | "PHONE">("WALK_IN");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [checkInDate, setCheckInDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [checkOutDate, setCheckOutDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [extraMattressQty, setExtraMattressQty] = useState(0);
  const [driverStayIncluded, setDriverStayIncluded] = useState(false);
  const [securityDepositRupees, setSecurityDepositRupees] = useState("0");
  const [collectHalfAdvance, setCollectHalfAdvance] = useState(true);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [createdBookingId, setCreatedBookingId] = useState<string | null>(null);
  const [razorpayLinkMsg, setRazorpayLinkMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Live phone-call stay estimate & 50% advance calculation
  const nights = Math.max(
    1,
    Math.round(
      (new Date(checkOutDate).getTime() - new Date(checkInDate).getTime()) /
        86400000
    ) || 1
  );
  const selectedRoomsRatePaise = rooms
    .filter((r) => selectedRoomIds.includes(r.id))
    .reduce((sum, r) => sum + r.base_rate_paise, 0);
  const estimatedTotalPaise =
    (selectedRoomsRatePaise + extraMattressQty * 50000) * nights;
  const estimatedHalfAdvancePaise = Math.round(estimatedTotalPaise * 0.5);

  function toggleRoomSelection(id: string) {
    setSelectedRoomIds((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedRoomIds.length === 0) {
      setStatus("Please select at least one room.");
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/dashboard/walk-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomIds: selectedRoomIds,
          source,
          guestName,
          guestPhone,
          checkInDate,
          checkOutDate,
          adults,
          children,
          extraMattressQty,
          driverStayIncluded,
          securityDepositPaise: Math.max(
            0,
            Math.round((Number(securityDepositRupees) || 0) * 100)
          ),
          collectHalfAdvance,
          notes: notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error ?? "Failed to create booking");
      } else {
        setCreatedBookingId(data.booking.id);
        setRazorpayLinkMsg(null);
        setStatus(
          `Confirmed ${data.booking.source} booking ${data.booking.booking_code} — public calendar blocked.`
        );
        setGuestName("");
        setGuestPhone("");
        setNotes("");
        router.refresh();
      }
    } catch {
      setStatus("Network error creating walk-in booking.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-stone-900">
        New Walk-In / Phone Booking
      </h2>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-stone-700">
          Select Room(s) (1 or more rooms under 1 Booking Code)
        </span>
        <div className="flex flex-wrap gap-2">
          {rooms.map((r) => {
            const isBooked = bookedBlocks.some(
              (b) =>
                b.roomId === r.id &&
                b.status !== "CANCELLED" &&
                b.status !== "CHECKED_OUT" &&
                b.checkInDate < checkOutDate &&
                b.checkOutDate > checkInDate
            );
            const checked = selectedRoomIds.includes(r.id) && !isBooked;
            return (
              <button
                key={r.id}
                type="button"
                disabled={isBooked}
                onClick={() => toggleRoomSelection(r.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isBooked
                    ? "cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400 line-through"
                    : checked
                      ? "border-amber-800 bg-amber-800 text-white"
                      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                #{r.room_number} {r.name} ({r.category},{" "}
                {formatInr(r.base_rate_paise)}/nt)
                {isBooked ? " [Booked]" : ""}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">

        <label className="text-xs font-medium text-stone-700">
          Booking Source
          <select
            value={source}
            onChange={(e) =>
              setSource(e.target.value as "WALK_IN" | "PHONE")
            }
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="WALK_IN">Walk-In</option>
            <option value="PHONE">Phone Reservation</option>
          </select>
        </label>

        <label className="text-xs font-medium text-stone-700">
          Guest Name
          <input
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-xs font-medium text-stone-700">
          Mobile Number
          <input
            type="tel"
            required
            placeholder="9876543210"
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-xs font-medium text-stone-700">
          Check-in Date
          <input
            type="date"
            required
            value={checkInDate}
            onChange={(e) => setCheckInDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-xs font-medium text-stone-700">
          Check-out Date
          <input
            type="date"
            required
            value={checkOutDate}
            onChange={(e) => setCheckOutDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-xs font-medium text-stone-700">
          Extra Mattress Qty (₹500/nt)
          <input
            type="number"
            min={0}
            max={10}
            value={extraMattressQty}
            onChange={(e) => setExtraMattressQty(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-xs font-medium text-stone-700">
          Security Deposit (INR)
          <input
            type="number"
            min={0}
            value={securityDepositRupees}
            onChange={(e) => setSecurityDepositRupees(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="flex items-center gap-2 pt-5 text-xs font-medium text-stone-700">
          <input
            type="checkbox"
            checked={driverStayIncluded}
            onChange={(e) => setDriverStayIncluded(e.target.checked)}
          />
          Driver Stay Included
        </label>

        <label className="text-xs font-medium text-stone-700">
          Adults
          <input
            type="number"
            min={1}
            max={30}
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-xs font-medium text-stone-700">
          Children
          <input
            type="number"
            min={0}
            max={10}
            value={children}
            onChange={(e) => setChildren(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-emerald-800">
          <input
            type="checkbox"
            checked={collectHalfAdvance}
            onChange={(e) => setCollectHalfAdvance(e.target.checked)}
          />
          Advance Payment Collected (Direct / Cash / UPI)
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
        <span>
          Stay Estimate ({nights} night{nights > 1 ? "s" : ""},{" "}
          {selectedRoomIds.length} room{selectedRoomIds.length > 1 ? "s" : ""}):{" "}
          <strong className="font-mono">{formatInr(estimatedTotalPaise)}</strong>
        </span>
        <span>
          50% Advance:{" "}
          <strong className="font-mono text-sm">
            {formatInr(estimatedHalfAdvancePaise)}
          </strong>{" "}
          ({collectHalfAdvance ? "Marked Paid" : "Pending Online / Razorpay"})
        </span>
      </div>

      <input
        type="text"
        placeholder="Notes (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />

      <button
        type="submit"
        disabled={loading || rooms.length === 0}
        className="rounded-lg bg-amber-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
      >
        {loading ? "Confirming..." : "Confirm & Block Calendar"}
      </button>

      {status && (
        <div className="space-y-2 rounded-lg bg-stone-100 p-3 text-sm text-stone-800">
          <p>{status}</p>
          {createdBookingId && !collectHalfAdvance && (
            <button
              type="button"
              onClick={async () => {
                const res = await fetch(
                  `/api/dashboard/bookings/${createdBookingId}/bill`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "CREATE_RAZORPAY_ORDER",
                      items: [],
                      extraChargesPaise: 0,
                      discountPaise: 0,
                    }),
                  }
                );
                const data = await res.json();
                if (res.ok) {
                  setRazorpayLinkMsg(
                    `Razorpay Order ${data.orderId} ready (${formatInr(data.grossAmountPaise)}). Open Make Bill to collect.`
                  );
                } else {
                  setRazorpayLinkMsg(data.error ?? "Failed to create Razorpay order");
                }
              }}
              className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Generate 50% Advance Razorpay Order
            </button>
          )}
          {razorpayLinkMsg && (
            <p className="text-xs font-semibold text-amber-900">
              {razorpayLinkMsg}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
