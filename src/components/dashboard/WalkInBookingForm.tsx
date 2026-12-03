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

export default function WalkInBookingForm({
  rooms,
}: {
  rooms: RoomOption[];
}) {
  const router = useRouter();
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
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
  const [collectHalfAdvance, setCollectHalfAdvance] = useState(true);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/dashboard/walk-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          source,
          guestName,
          guestPhone,
          checkInDate,
          checkOutDate,
          adults,
          children,
          collectHalfAdvance,
          notes: notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error ?? "Failed to create booking");
      } else {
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs font-medium text-stone-700">
          Room
          <select
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            required
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.room_number} — {r.name} ({r.category},{" "}
                {formatInr(r.base_rate_paise)}/night)
              </option>
            ))}
          </select>
        </label>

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
          Adults
          <input
            type="number"
            min={1}
            max={10}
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

        <label className="flex items-center gap-2 pt-5 text-xs font-medium text-stone-700">
          <input
            type="checkbox"
            checked={collectHalfAdvance}
            onChange={(e) => setCollectHalfAdvance(e.target.checked)}
          />
          50% Advance Collected
        </label>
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
        <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-800">
          {status}
        </p>
      )}
    </form>
  );
}
