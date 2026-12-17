"use client";

import { useState } from "react";
import { formatDateDDMMYYYY } from "@/lib/date";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";
import { calculateOnlineGrossUp } from "@/services/folio";
import { formatInr } from "@/services/pricing";

export interface PublicRoomCard {
  id: string;
  name: string;
  room_number: string;
  category: "AC" | "NON_AC";
  base_rate_paise: number;
  allow_ac_switch?: boolean;
  non_ac_rate_paise?: number | null;
  max_adults: number;
  max_children: number;
  amenities: string[];
  description: string | null;
  image_url?: string | null;
  bed_type?: string;
  bathroom_type?: string;
  has_balcony?: boolean;
  weekend_rate_paise?: number | null;
  discount_enabled?: boolean;
  discount_percent?: number;
  photos?: {
    hero?: string | null;
    bathroom?: string | null;
    balcony?: string | null;
    gallery?: string[];
  };
  pricing?: {
    nights: number;
    originalTotalPaise?: number;
    discountTotalPaise?: number;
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
  const [roomModes, setRoomModes] = useState<Record<string, "AC" | "NON_AC">>(
    {}
  );
  const [photoTabs, setPhotoTabs] = useState<
    Record<string, "hero" | "bathroom" | "balcony">
  >({});
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "hi" | "mr">(
    "en"
  );
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [bookingStatus, setBookingStatus] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);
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
    setBookingSuccess(false);
    try {
      const idempotencyKey = `web_${selectedRoom.id}_${checkInDate}_${checkOutDate}_${Date.now()}`;
      const selectedMode =
        roomModes[selectedRoom.id] ?? selectedRoom.category;
      const res = await fetch("/api/bookings/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: selectedRoom.id,
          selectedMode,
          checkInDate,
          checkOutDate,
          adults,
          children,
          guestName,
          guestPhone,
          guestEmail,
          preferredLanguage,
          policyAccepted,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingStatus(data.error ?? "Booking failed");
      } else {
        setBookingSuccess(true);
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

  const displayedRooms =
    category === "ALL" ? rooms : rooms.filter((r) => r.category === category);

  return (
    <section id="rooms" className="space-y-8">
      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-md">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
            Step 1 · Check Live Room Availability
          </p>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            Pay only 50% today · Balance at check-in
          </span>
        </div>

        <form
          onSubmit={handleSearch}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <label className="flex flex-col text-xs font-semibold text-stone-700">
            Check-in (DD/MM/YYYY)
            <DateInputDDMMYYYY
              ariaLabel="Check-in Date"
              value={checkInDate}
              onChange={(val) => setCheckInDate(val)}
              required
              className="mt-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-sm focus:border-amber-700 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="flex flex-col text-xs font-semibold text-stone-700">
            Check-out (DD/MM/YYYY)
            <DateInputDDMMYYYY
              ariaLabel="Check-out Date"
              value={checkOutDate}
              onChange={(val) => setCheckOutDate(val)}
              required
              className="mt-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-sm focus:border-amber-700 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="flex flex-col text-xs font-semibold text-stone-700">
            Adults
            <input
              type="number"
              min={1}
              max={10}
              value={adults}
              onChange={(e) => setAdults(Number(e.target.value))}
              className="mt-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-sm focus:border-amber-700 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="flex flex-col text-xs font-semibold text-stone-700">
            Children
            <input
              type="number"
              min={0}
              max={10}
              value={children}
              onChange={(e) => setChildren(Number(e.target.value))}
              className="mt-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-sm focus:border-amber-700 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="flex flex-col text-xs font-semibold text-stone-700">
            Room Type
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as "ALL" | "AC" | "NON_AC")
              }
              className="mt-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-sm focus:border-amber-700 focus:bg-white focus:outline-none"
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
              className="w-full rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-900 disabled:opacity-60"
            >
              {searching ? "Checking..." : "Search Rooms"}
            </button>
          </div>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["ALL", `All Rooms (${rooms.length})`],
              [
                "AC",
                `AC Suites (${rooms.filter((r) => r.category === "AC").length})`,
              ],
              [
                "NON_AC",
                `Non-AC Courtyard (${
                  rooms.filter((r) => r.category === "NON_AC").length
                })`,
              ],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                category === key
                  ? "bg-stone-900 text-white"
                  : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-stone-500">
          Direct booking · Best price guaranteed · Zero platform fee
        </p>
      </div>

      {searchError && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {searchError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {displayedRooms.length === 0 ? (
          <p className="col-span-full rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
            No rooms available for the selected dates and occupancy. Try
            adjusting dates or guest count.
          </p>
        ) : (
          displayedRooms.map((room) => {
            const heroPhoto = room.photos?.hero || room.image_url || null;
            const bathPhoto = room.photos?.bathroom || null;
            const balconyPhoto = room.photos?.balcony || null;
            const availablePhotoTabs = [
              ...(heroPhoto ? ([["hero", "Room", heroPhoto]] as const) : []),
              ...(bathPhoto
                ? ([["bathroom", "Bathroom", bathPhoto]] as const)
                : []),
              ...(balconyPhoto
                ? ([["balcony", "Balcony", balconyPhoto]] as const)
                : []),
            ];
            const currentTab = photoTabs[room.id] ?? "hero";
            const activePhotoUrl =
              availablePhotoTabs.find(([k]) => k === currentTab)?.[2] ??
              availablePhotoTabs[0]?.[2] ??
              null;

            return (
              <article
                key={room.id}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border border-stone-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md dark:border-[#292524] dark:bg-[#1C1917]"
              >
                <div>
                  {activePhotoUrl && (
                    <div className="mb-4 space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activePhotoUrl}
                        alt={`${room.name} (${currentTab})`}
                        className="h-48 w-full rounded-2xl object-cover"
                      />
                      {availablePhotoTabs.length > 1 && (
                        <div className="flex gap-1.5">
                          {availablePhotoTabs.map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() =>
                                setPhotoTabs((prev) => ({
                                  ...prev,
                                  [room.id]: key,
                                }))
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                currentTab === key
                                  ? "bg-amber-800 text-white"
                                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-stone-900">
                        {room.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-stone-500">
                        Room {room.room_number} &middot; Up to {room.max_adults}{" "}
                        adults, {room.max_children} children
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        room.category === "AC"
                          ? "bg-sky-100 text-sky-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {room.category === "AC" ? "AC Suite" : "Non-AC"}
                    </span>
                  </div>

                  {(room.bed_type || room.bathroom_type || room.has_balcony) && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-amber-900">
                      {room.bed_type && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5">
                          {room.bed_type.replace(/_/g, " ")} Bed
                        </span>
                      )}
                      {room.bathroom_type && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5">
                          {room.bathroom_type === "ATTACHED_WESTERN"
                            ? "Western Bath"
                            : "Indian Bath"}
                        </span>
                      )}
                      {room.has_balcony && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5">
                          Private Balcony
                        </span>
                      )}
                    </div>
                  )}

                {room.description && (
                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    {room.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {room.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 space-y-3 border-t border-stone-100 pt-4">
                {room.allow_ac_switch && room.non_ac_rate_paise && (
                  <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 text-xs">
                    <span className="font-medium text-stone-700">
                      Switch Mode (Save on Stay):
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setRoomModes((prev) => ({
                            ...prev,
                            [room.id]: "AC",
                          }))
                        }
                        className={`rounded-lg px-2.5 py-1 font-semibold ${
                          (roomModes[room.id] ?? room.category) === "AC"
                            ? "bg-sky-700 text-white"
                            : "bg-white text-stone-700"
                        }`}
                      >
                        AC ({formatInr(room.base_rate_paise)})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomModes((prev) => ({
                            ...prev,
                            [room.id]: "NON_AC",
                          }))
                        }
                        className={`rounded-lg px-2.5 py-1 font-semibold ${
                          (roomModes[room.id] ?? room.category) === "NON_AC"
                            ? "bg-emerald-700 text-white"
                            : "bg-white text-stone-700"
                        }`}
                      >
                        Non-AC ({formatInr(room.non_ac_rate_paise)})
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xl font-extrabold text-stone-900">
                        {formatInr(
                          (roomModes[room.id] ?? room.category) === "NON_AC" &&
                            room.non_ac_rate_paise
                            ? room.non_ac_rate_paise
                            : room.base_rate_paise
                        )}{" "}
                        <span className="text-xs font-normal text-stone-500">
                          / night
                        </span>
                      </p>
                      {room.discount_enabled &&
                      room.discount_percent &&
                      room.discount_percent > 0 ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          Save {room.discount_percent}%
                        </span>
                      ) : null}
                    </div>
                    {room.pricing ? (
                      <p className="mt-0.5 text-xs font-semibold text-amber-800">
                        {room.pricing.originalTotalPaise &&
                        room.pricing.originalTotalPaise >
                          room.pricing.roomTotalPaise ? (
                          <span className="mr-1.5 text-stone-400 line-through">
                            {formatInr(room.pricing.originalTotalPaise)}
                          </span>
                        ) : null}
                        {room.pricing.nights} nights: Total{" "}
                        {formatInr(room.pricing.roomTotalPaise)} &middot; 50%
                        Advance {formatInr(room.pricing.advanceAmountPaise)}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-emerald-700">
                        50% advance locks room for 15 mins
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRoom(room);
                      setBookingStatus(null);
                      setBookingSuccess(false);
                    }}
                    className="rounded-xl bg-amber-800 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-900"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </article>
            );
          })
        )}
      </div>

      {selectedRoom && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Step 2 · Lock Your Stay (15-Min Hold)
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-stone-900">
                  {selectedRoom.name}
                </h3>
                <p className="text-xs text-stone-500">
                  {formatDateDDMMYYYY(checkInDate)} &rarr;{" "}
                  {formatDateDDMMYYYY(checkOutDate)} &middot; {adults} Adults
                  {children > 0 ? `, ${children} Children` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-500 hover:bg-stone-100 hover:text-stone-900"
              >
                Close
              </button>
            </div>

            {selectedRoom.pricing && (() => {
              const grossUp = calculateOnlineGrossUp(
                selectedRoom.pricing.advanceAmountPaise
              );
              return (
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-amber-50 p-3.5 text-xs">
                  <div>
                    <span className="text-stone-600">Stay Total</span>
                    <p className="text-sm font-bold text-stone-900">
                      {formatInr(selectedRoom.pricing.roomTotalPaise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-stone-600">50% Advance + 2.36% Fee</span>
                    <p className="text-sm font-bold text-stone-900">
                      {formatInr(grossUp.baseAmountPaise)} +{" "}
                      {formatInr(grossUp.convenienceFeePaise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-amber-900">Total Online</span>
                    <p className="text-sm font-extrabold text-amber-900">
                      {formatInr(grossUp.grossAmountPaise)}
                    </p>
                  </div>
                </div>
              );
            })()}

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
                className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
              <input
                type="tel"
                placeholder="10-digit Mobile (e.g. 9876543210)"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                required
                className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
              <select
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as "en" | "hi" | "mr")
                }
                className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              >
                <option value="en">WhatsApp: English</option>
                <option value="mr">WhatsApp: मराठी</option>
                <option value="hi">WhatsApp: हिन्दी</option>
              </select>
              <div className="max-h-24 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-[11px] leading-relaxed text-stone-600 sm:col-span-2">
                <strong>Policy Summary:</strong> Check-in 12:00 PM / Check-out
                10:00 AM. Valid Govt ID required. Malvani food requires 15h
                (standard) / 24h (custom) notice. Cancellation: 15+ days = 100%
                advance refund (gateway fee non-refundable); 7–14 days = 50%
                refund; &lt;7 days or Peak Dates (Dec 24–Jan 2, May) =
                non-refundable.
              </div>
              <label className="flex items-start gap-2 text-xs text-stone-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  required
                  className="mt-0.5"
                />
                <span>
                  I have read and agree to the Booking, Food, and Cancellation
                  Policies.
                </span>
              </label>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={submitting || !policyAccepted}
                  className="w-full rounded-xl bg-amber-800 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-amber-900 disabled:opacity-60"
                >
                  {submitting
                    ? "Creating 15-min Soft Lock & Razorpay Order..."
                    : "Proceed to 50% Advance Payment"}
                </button>
              </div>
            </form>

            {bookingStatus && (
              <p
                className={`mt-4 rounded-xl p-3.5 text-sm font-medium ${
                  bookingSuccess
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border border-red-200 bg-red-50 text-red-800"
                }`}
              >
                {bookingStatus}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
