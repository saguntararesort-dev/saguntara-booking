"use client";

import { useState } from "react";
import { formatInr } from "@/services/pricing";

export interface PublicRoomCard {
  id: string;
  name: string;
  room_number: string;
  category: "AC" | "NON_AC";
  base_rate_paise: number;
  max_adults: number;
  max_children: number;
  amenities: string[];
  description: string | null;
  pricing?: {
    nights: number;
    roomTotalPaise: number;
    advanceAmountPaise: number;
  };
}

interface Props {
  initialRooms: PublicRoomCard[];
}

function defaultCheckIn(): string {
  const d = new Date(Date.now() + 2 * 86400000);
  return d.toISOString().slice(0, 10);
}

function defaultCheckOut(): string {
  const d = new Date(Date.now() + 4 * 86400000);
  return d.toISOString().slice(0, 10);
}

export default function BookingSearchClient({ initialRooms }: Props) {
  const [checkInDate, setCheckInDate] = useState(defaultCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(defaultCheckOut);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [category, setCategory] = useState<"ALL" | "AC" | "NON_AC">("ALL");
  const [rooms, setRooms] = useState<PublicRoomCard[]>(initialRooms);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedRoom, setSelectedRoom] = useState<PublicRoomCard | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "hi" | "mr">(
    "en"
  );
  const [bookingStatus, setBookingStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    setSearchError(null);
    try {
      const params = new URLSearchParams({
        checkInDate,
        checkOutDate,
        adults: String(adults),
        children: String(children),
        category,
      });
      const res = await fetch(`/api/rooms/search?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.error ?? "Unable to search rooms");
      } else {
        setRooms(data.rooms ?? []);
      }
    } catch {
      setSearchError("Network error while searching rooms");
    } finally {
      setSearching(false);
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoom) return;
    setSubmitting(true);
    setBookingStatus(null);
    try {
      const idempotencyKey = `web_${selectedRoom.id}_${checkInDate}_${checkOutDate}_${Date.now()}`;
      const res = await fetch("/api/bookings/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: selectedRoom.id,
          checkInDate,
          checkOutDate,
          adults,
          children,
          guestName,
          guestPhone,
          guestEmail,
          preferredLanguage,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingStatus(data.error ?? "Booking failed");
      } else {
        setBookingStatus(
          `Reservation ${data.bookingCode} soft-locked for 15 minutes! 50% Advance: ${formatInr(data.advanceAmountPaise)} (Order: ${data.razorpayOrderId}).`
        );
      }
    } catch {
      setBookingStatus("Network error while creating reservation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="rooms" className="space-y-8">
      <form
        onSubmit={handleSearch}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
      >
        <label className="flex flex-col text-xs font-medium text-stone-700">
          Check-in
          <input
            type="date"
            value={checkInDate}
            onChange={(e) => setCheckInDate(e.target.value)}
            required
            className="mt-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="flex flex-col text-xs font-medium text-stone-700">
          Check-out
          <input
            type="date"
            value={checkOutDate}
            onChange={(e) => setCheckOutDate(e.target.value)}
            required
            className="mt-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="flex flex-col text-xs font-medium text-stone-700">
          Adults
          <input
            type="number"
            min={1}
            max={10}
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
            className="mt-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="flex flex-col text-xs font-medium text-stone-700">
          Children
          <input
            type="number"
            min={0}
            max={10}
            value={children}
            onChange={(e) => setChildren(Number(e.target.value))}
            className="mt-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="flex flex-col text-xs font-medium text-stone-700">
          Room Type
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as "ALL" | "AC" | "NON_AC")
            }
            className="mt-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="ALL">All (AC &amp; Non-AC)</option>
            <option value="AC">AC Rooms</option>
            <option value="NON_AC">Non-AC Rooms</option>
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={searching}
            className="w-full rounded-lg bg-amber-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-900 disabled:opacity-60"
          >
            {searching ? "Checking..." : "Search Rooms"}
          </button>
        </div>
      </form>

      {searchError && (
        <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
          {searchError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {rooms.length === 0 ? (
          <p className="col-span-full rounded-xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600">
            No rooms available for the selected dates and occupancy.
          </p>
        ) : (
          rooms.map((room) => (
            <article
              key={room.id}
              className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-stone-900">
                      {room.name}
                    </h3>
                    <p className="text-xs text-stone-500">
                      Room {room.room_number} &middot; Max {room.max_adults}{" "}
                      adults, {room.max_children} children
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      room.category === "AC"
                        ? "bg-sky-100 text-sky-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {room.category === "AC" ? "AC" : "Non-AC"}
                  </span>
                </div>

                {room.description && (
                  <p className="mt-2 text-sm text-stone-600">
                    {room.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {room.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="rounded-md bg-stone-100 px-2 py-0.5 text-xs text-stone-700"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
                <div>
                  <p className="text-base font-bold text-stone-900">
                    {formatInr(room.base_rate_paise)}{" "}
                    <span className="text-xs font-normal text-stone-500">
                      / night
                    </span>
                  </p>
                  {room.pricing && (
                    <p className="text-xs text-amber-800">
                      {room.pricing.nights} nights: Total{" "}
                      {formatInr(room.pricing.roomTotalPaise)} &middot; 50%
                      Advance {formatInr(room.pricing.advanceAmountPaise)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRoom(room);
                    setBookingStatus(null);
                  }}
                  className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
                >
                  Book Now
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {selectedRoom && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-stone-900">
              Complete 50% Advance Booking — {selectedRoom.name}
            </h3>
            <button
              type="button"
              onClick={() => setSelectedRoom(null)}
              className="text-xs font-medium text-stone-600 hover:text-stone-900"
            >
              Close
            </button>
          </div>
          <form
            onSubmit={handleCreateOrder}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <input
              type="text"
              placeholder="Full Name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              required
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="tel"
              placeholder="10-digit Mobile (e.g. 9876543210)"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              required
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            />
            <select
              value={preferredLanguage}
              onChange={(e) =>
                setPreferredLanguage(e.target.value as "en" | "hi" | "mr")
              }
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              <option value="en">WhatsApp Language: English</option>
              <option value="mr">WhatsApp Language: मराठी (Marathi)</option>
              <option value="hi">WhatsApp Language: हिन्दी (Hindi)</option>
            </select>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-amber-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
              >
                {submitting
                  ? "Creating 15-min Soft Lock & Razorpay Order..."
                  : "Proceed to 50% Advance Payment"}
              </button>
            </div>
          </form>
          {bookingStatus && (
            <p className="mt-3 rounded-lg bg-white p-3 text-sm font-medium text-stone-800">
              {bookingStatus}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
