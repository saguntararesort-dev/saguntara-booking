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
  allow_ac_switch?: boolean;
  non_ac_rate_paise?: number | null;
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
  compactDrawer = false,
}: {
  rooms: RoomOption[];
  bookedBlocks?: BookedBlockLite[];
  compactDrawer?: boolean;
}) {
  const router = useRouter();
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(
    rooms[0]?.id ? [rooms[0].id] : []
  );
  const [roomModes, setRoomModes] = useState<Record<string, "AC" | "NON_AC">>(
    {}
  );
  const [source, setSource] = useState<"WALK_IN" | "PHONE">("WALK_IN");
  const [bookingType, setBookingType] = useState<"ADVANCE" | "DIRECT_WALK_IN">("ADVANCE");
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
  const [showOptional, setShowOptional] = useState(false);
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
    .reduce((sum, r) => {
      const mode = roomModes[r.id] ?? r.category;
      const rate =
        mode === "NON_AC" && r.allow_ac_switch && r.non_ac_rate_paise
          ? r.non_ac_rate_paise
          : r.base_rate_paise;
      return sum + rate;
    }, 0);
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
          roomModes,
          source,
          bookingType,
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
          collectHalfAdvance: bookingType === "DIRECT_WALK_IN" ? false : collectHalfAdvance,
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
      className={
        compactDrawer
          ? "space-y-4"
          : "space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      }
    >
      {!compactDrawer && (
        <h2 className="text-lg font-semibold text-stone-900">
          New Walk-In / Phone Booking
        </h2>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-stone-700">
            Assign Room(s) for Selected Dates ({selectedRoomIds.length} selected)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedRoomIds(
                  rooms
                    .filter(
                      (r) =>
                        !bookedBlocks.some(
                          (b) =>
                            b.roomId === r.id &&
                            b.status !== "CANCELLED" &&
                            b.status !== "CHECKED_OUT" &&
                            b.checkInDate < checkOutDate &&
                            b.checkOutDate > checkInDate
                        )
                    )
                    .map((r) => r.id)
                )
              }
              className="rounded-md border border-stone-300 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
            >
              Select All Available
            </button>
            <button
              type="button"
              onClick={() => setSelectedRoomIds([])}
              className="rounded-md border border-stone-300 px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-100"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
            const activeMode = roomModes[r.id] ?? r.category;
            const activeRate =
              activeMode === "NON_AC" &&
              r.allow_ac_switch &&
              r.non_ac_rate_paise
                ? r.non_ac_rate_paise
                : r.base_rate_paise;

            return (
              <div
                key={r.id}
                onClick={() => {
                  if (!isBooked) toggleRoomSelection(r.id);
                }}
                role="button"
                tabIndex={isBooked ? -1 : 0}
                onKeyDown={(e) => {
                  if (!isBooked && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    toggleRoomSelection(r.id);
                  }
                }}
                className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                  isBooked
                    ? "cursor-not-allowed border-stone-200 bg-stone-100 opacity-60"
                    : checked
                      ? "cursor-pointer border-2 border-amber-700 bg-amber-50 shadow-xs"
                      : "cursor-pointer border-stone-200 bg-white hover:border-amber-400"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isBooked}
                      onChange={() => {}}
                      className="h-4 w-4 accent-amber-800"
                    />
                    <div>
                      <p className="text-xs font-bold text-stone-900">
                        #{r.room_number} {r.name}
                      </p>
                      <p className="font-mono text-[11px] font-semibold text-amber-900">
                        {formatInr(activeRate)}/night
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isBooked
                        ? "bg-red-100 text-red-800"
                        : checked
                          ? "bg-amber-800 text-white"
                          : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {isBooked ? "Booked" : checked ? "Assigned" : "Available"}
                  </span>
                </div>

                {r.allow_ac_switch && r.non_ac_rate_paise && !isBooked && (
                  <div
                    className="mt-2.5 flex gap-1 border-t border-stone-200 pt-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setRoomModes((prev) => ({ ...prev, [r.id]: "AC" }))
                      }
                      className={`flex-1 rounded-md px-2 py-1 text-[10px] font-bold ${
                        activeMode === "AC"
                          ? "bg-sky-700 text-white"
                          : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      AC ({formatInr(r.base_rate_paise)})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRoomModes((prev) => ({ ...prev, [r.id]: "NON_AC" }))
                      }
                      className={`flex-1 rounded-md px-2 py-1 text-[10px] font-bold ${
                        activeMode === "NON_AC"
                          ? "bg-emerald-700 text-white"
                          : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      Non-AC ({formatInr(r.non_ac_rate_paise)})
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">

        <label className="text-xs font-medium text-stone-700">
          Booking Type
          <select
            value={bookingType}
            onChange={(e) =>
              setBookingType(e.target.value as "ADVANCE" | "DIRECT_WALK_IN")
            }
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="ADVANCE">Advance Booking (50% Advance)</option>
            <option value="DIRECT_WALK_IN">Direct / Walk-In Stay (No Advance)</option>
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

        {bookingType === "ADVANCE" ? (
          <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-emerald-800">
            <input
              type="checkbox"
              checked={collectHalfAdvance}
              onChange={(e) => setCollectHalfAdvance(e.target.checked)}
            />
            Advance Payment Collected (Direct / Cash / UPI)
          </label>
        ) : (
          <div className="flex items-center gap-2 pt-5 text-xs font-semibold text-sky-800">
            Direct Check-In Enabled (Advance: ₹0)
          </div>
        )}
      </div>

      {/* Progressive Disclosure: Optional Details Accordion */}
      <div className="rounded-xl border border-stone-200 bg-stone-50/70 dark:border-[#292524] dark:bg-[#141210]">
        <button
          type="button"
          onClick={() => setShowOptional((prev) => !prev)}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-stone-700 dark:text-[#A8A29E]"
        >
          <span>Optional Details ({showOptional ? "−" : "+"})</span>
          <span className="text-[11px] font-normal text-stone-500">
            Extra Mattress, Security Deposit, Driver Stay, Notes
          </span>
        </button>

        {showOptional && (
          <div className="grid grid-cols-1 gap-3 border-t border-stone-200 p-3.5 sm:grid-cols-2 dark:border-[#292524]">
            <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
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

            <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
              Security Deposit (INR)
              <input
                type="number"
                min={0}
                value={securityDepositRupees}
                onChange={(e) => setSecurityDepositRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-[#A8A29E] sm:col-span-2">
              <input
                type="checkbox"
                checked={driverStayIncluded}
                onChange={(e) => setDriverStayIncluded(e.target.checked)}
              />
              Driver Stay Included
            </label>

            <input
              type="text"
              placeholder="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm sm:col-span-2"
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
        <span>
          Stay Estimate ({nights} night{nights > 1 ? "s" : ""},{" "}
          {selectedRoomIds.length} room{selectedRoomIds.length > 1 ? "s" : ""}):{" "}
          <strong className="font-mono">{formatInr(estimatedTotalPaise)}</strong>
        </span>
        <span>
          {bookingType === "DIRECT_WALK_IN" ? (
            <>
              Direct Stay: <strong className="font-mono text-sm">₹0 Advance</strong> (Instant Check-In)
            </>
          ) : (
            <>
              50% Advance:{" "}
              <strong className="font-mono text-sm">
                {formatInr(estimatedHalfAdvancePaise)}
              </strong>{" "}
              ({collectHalfAdvance ? "Marked Paid" : "Pending Online / Razorpay"})
            </>
          )}
        </span>
      </div>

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
