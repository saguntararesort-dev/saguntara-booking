"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check } from "lucide-react";
import { formatInr } from "@/services/pricing";
import { formatDateDDMMYYYY } from "@/lib/date";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";
import CustomerSelect, { type CustomerOption } from "./CustomerSelect";

interface RoomOption {
  id: string;
  name: string;
  room_number: string;
  category: "AC" | "NON_AC";
  room_category?: "Standard" | "Deluxe" | "Family" | "Cottage";
  base_rate_paise: number;
  allow_ac_switch?: boolean;
  non_ac_rate_paise?: number | null;
  base_capacity?: number;
  max_capacity?: number;
  extra_bed_allowed?: boolean;
  extra_bed_rate?: number;
}

export interface BookedBlockLite {
  roomId: string;
  checkInDate: string;
  checkOutDate: string;
  status: string;
}

type PaymentAction = "RAZORPAY_LINK" | "PAID_NOW" | "WALK_IN_DIRECT";

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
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
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1: Guest & Dates
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerOption | null>(null);
  const [guestPhone, setGuestPhone] = useState("");
  const [guestName, setGuestName] = useState("");
  const [returningGuestInfo, setReturningGuestInfo] = useState<{
    found: boolean;
    previousStays: number;
  } | null>(null);
  const [source, setSource] = useState<"WALK_IN" | "PHONE">("WALK_IN");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [checkInDate, setCheckInDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [checkOutDate, setCheckOutDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [showOptional, setShowOptional] = useState(false);
  const [extraMattressQty, setExtraMattressQty] = useState(0);
  const [securityDepositRupees, setSecurityDepositRupees] = useState("0");
  const [driverStayIncluded, setDriverStayIncluded] = useState(false);
  const [notes, setNotes] = useState("");

  // Step 2: Available Room Assignment & Payment
  const [availableRooms, setAvailableRooms] = useState<RoomOption[]>(() =>
    rooms.filter(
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
  );
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [roomModes, setRoomModes] = useState<Record<string, "AC" | "NON_AC">>(
    {}
  );
  const [roomDates, setRoomDates] = useState<
    Record<string, { checkInDate: string; checkOutDate: string }>
  >({});

  // 3-Way Payment Action
  const [paymentAction, setPaymentAction] =
    useState<PaymentAction>("PAID_NOW");
  const [manualPaymentMode, setManualPaymentMode] = useState<
    "UPI_QR" | "CASH"
  >("UPI_QR");
  const [manualAdvanceRupees, setManualAdvanceRupees] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<{
    id: string;
    bookingCode: string;
    guestName: string;
    guestPhone: string;
    shortUrl?: string;
    amountPaise?: number;
  } | null>(null);

  const nights = Math.max(
    1,
    Math.round(
      (new Date(checkOutDate).getTime() - new Date(checkInDate).getTime()) /
        86400000
    ) || 1
  );

  const selectedRoomsList = availableRooms.filter((r) =>
    selectedRoomIds.includes(r.id)
  );

  const selectedRoomsStayPaise = selectedRoomsList.reduce((sum, r) => {
    const mode = roomModes[r.id] ?? r.category;
    const rate =
      mode === "NON_AC" && r.allow_ac_switch && r.non_ac_rate_paise
        ? r.non_ac_rate_paise
        : r.base_rate_paise;
    const rDates = roomDates[r.id];
    const rIn = rDates?.checkInDate ?? checkInDate;
    const rOut = rDates?.checkOutDate ?? checkOutDate;
    const rNights = Math.max(
      1,
      Math.round((new Date(rOut).getTime() - new Date(rIn).getTime()) / 86400000) ||
        1
    );
    return sum + rate * rNights;
  }, 0);

  const combinedMaxCapacity = selectedRoomsList.reduce(
    (sum, r) => sum + (r.max_capacity ?? 3),
    0
  );
  const totalGuests = adults + children;
  const capacityExceeded =
    selectedRoomsList.length > 0 && totalGuests > combinedMaxCapacity;

  const estimatedTotalPaise =
    selectedRoomsStayPaise + extraMattressQty * 50000 * nights;
  const estimatedHalfAdvancePaise = Math.round(estimatedTotalPaise * 0.5);
  const effectiveAdvancePaise =
    paymentAction === "WALK_IN_DIRECT"
      ? 0
      : paymentAction === "PAID_NOW" && manualAdvanceRupees !== ""
        ? Math.max(0, Math.round((Number(manualAdvanceRupees) || 0) * 100))
        : estimatedHalfAdvancePaise;

  // Repeat-guest auto-fill when 10-digit mobile is entered
  useEffect(() => {
    const digits = guestPhone.replace(/[^0-9]/g, "");
    if (digits.length !== 10) {
      setReturningGuestInfo(null);
      return;
    }

    let cancelled = false;
    async function lookup() {
      try {
        const res = await fetch(
          `/api/dashboard/guests/lookup?phone=${encodeURIComponent(digits)}`
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        if (data.found && data.guestName) {
          setReturningGuestInfo({
            found: true,
            previousStays: Number(data.previousStays ?? 1),
          });
          setGuestName((prev) => (prev.trim() ? prev : data.guestName));
        } else {
          setReturningGuestInfo(null);
        }
      } catch {
        // Ignore lookup error
      }
    }
    void lookup();
    return () => {
      cancelled = true;
    };
  }, [guestPhone]);

  async function fetchAvailableRoomsForDates() {
    setLoadingRooms(true);
    try {
      const res = await fetch(
        `/api/dashboard/rooms/available?checkIn=${encodeURIComponent(checkInDate)}&checkOut=${encodeURIComponent(checkOutDate)}`
      );
      if (res.ok) {
        const data = await res.json();
        const nextRooms: RoomOption[] = data.rooms ?? [];
        setAvailableRooms(nextRooms);
        setSelectedRoomIds((prev) => {
          const validIds = prev.filter((id) =>
            nextRooms.some((r) => r.id === id)
          );
          return validIds.length > 0
            ? validIds
            : nextRooms[0]?.id
              ? [nextRooms[0].id]
              : [];
        });
      }
    } finally {
      setLoadingRooms(false);
    }
  }

  function normalizeMobile10(raw: string): string {
    const digits = raw.replace(/[^0-9]/g, "");
    if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
    return digits;
  }

  async function handleGoToStep2() {
    setStatus(null);
    const normalizedPhone = normalizeMobile10(guestPhone);
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      setStatus("Please enter a valid 10-digit Indian mobile number (starting with 6–9).");
      return;
    }
    if (guestName.trim().length < 2) {
      setStatus("Please enter the guest's full name.");
      return;
    }
    if (checkOutDate <= checkInDate) {
      setStatus("Check-out date must be after check-in date.");
      return;
    }

    // Instant client-side pre-filter from cached rooms & bookedBlocks so Step 2 opens with 0ms wait
    const preFiltered = rooms.filter(
      (r) =>
        !bookedBlocks.some(
          (b) =>
            b.roomId === r.id &&
            b.status !== "CANCELLED" &&
            b.status !== "CHECKED_OUT" &&
            b.checkInDate < checkOutDate &&
            b.checkOutDate > checkInDate
        )
    );
    setAvailableRooms(preFiltered);
    setSelectedRoomIds((prev) => {
      const validIds = prev.filter((id) =>
        preFiltered.some((r) => r.id === id)
      );
      return validIds.length > 0
        ? validIds
        : preFiltered[0]?.id
          ? [preFiltered[0].id]
          : [];
    });

    setStep(2);
    void fetchAvailableRoomsForDates();
  }

  function toggleRoomSelection(id: string) {
    setSelectedRoomIds((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const activeSelectedRoomIds = selectedRoomsList.map((r) => r.id);
    if (activeSelectedRoomIds.length === 0) {
      setStatus("Please select at least one available room.");
      return;
    }
    setLoading(true);
    setStatus(null);
    setCreatedBooking(null);
    try {
      const res = await fetch("/api/dashboard/walk-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomIds: activeSelectedRoomIds,
          roomModes,
          roomDates,
          customerId: selectedCustomer?.id || undefined,
          source,
          bookingType:
            paymentAction === "WALK_IN_DIRECT" ? "DIRECT_WALK_IN" : "ADVANCE",
          paymentAction,
          manualPaymentMode:
            paymentAction === "PAID_NOW" ? manualPaymentMode : undefined,
          manualAdvancePaise:
            paymentAction === "PAID_NOW" ? effectiveAdvancePaise : undefined,
          collectHalfAdvance: paymentAction === "PAID_NOW",
          guestName,
          guestPhone: normalizeMobile10(guestPhone),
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
          notes: notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const fieldSummary =
          data.details && typeof data.details === "object"
            ? Object.entries(data.details as Record<string, string[]>)
                .filter(([, v]) => Array.isArray(v) && v.length > 0)
                .map(([k, v]) => `${k}: ${v.join(", ")}`)
                .join(" | ")
            : "";
        setStatus(
          fieldSummary
            ? `${data.error ?? "Failed to create booking"} (${fieldSummary})`
            : (data.error ?? "Failed to create booking")
        );
        return;
      }

      const bookingId = data.booking.id as string;
      const bookingCode = data.booking.booking_code as string;

      if (paymentAction === "RAZORPAY_LINK") {
        const linkRes = await fetch("/api/payments/razorpay/create-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookingId }),
        });
        const linkData = await linkRes.json();
        if (!linkRes.ok) {
          setStatus(
            `Booking ${bookingCode} saved as Pending Advance, but Razorpay link failed: ${linkData.error ?? "Check Razorpay keys"}`
          );
          setCreatedBooking({
            id: bookingId,
            bookingCode,
            guestName,
            guestPhone,
          });
        } else {
          setCreatedBooking({
            id: bookingId,
            bookingCode,
            guestName,
            guestPhone,
            shortUrl: linkData.shortUrl,
            amountPaise: linkData.amountPaise,
          });
          setStatus(
            `Booking ${bookingCode} saved! Razorpay 50% advance link generated.`
          );
        }
      } else {
        setCreatedBooking({
          id: bookingId,
          bookingCode,
          guestName,
          guestPhone: normalizeMobile10(guestPhone),
        });
        setStatus(
          paymentAction === "WALK_IN_DIRECT"
            ? `Direct Walk-In ${bookingCode} checked in! Calendar locked.`
            : `Confirmed ${bookingCode} & advance recorded! Calendar locked.`
        );
      }

      setGuestName("");
      setGuestPhone("");
      setNotes("");
      setReturningGuestInfo(null);
      router.refresh();
    } catch {
      setStatus("Network error creating booking.");
    } finally {
      setLoading(false);
    }
  }

  function buildWhatsAppLinkUrl(): string {
    if (!createdBooking) return "#";
    const digits = createdBooking.guestPhone.replace(/[^0-9]/g, "");
    const phoneWithCountry = digits.length === 10 ? `91${digits}` : digits;
    const msg = createdBooking.shortUrl
      ? `Namaste ${createdBooking.guestName}! Your booking ${createdBooking.bookingCode} at Saguntara Homestay (${formatDateDDMMYYYY(checkInDate)} to ${formatDateDDMMYYYY(checkOutDate)}) is reserved. Please pay the 50% advance (${formatInr(createdBooking.amountPaise ?? estimatedHalfAdvancePaise)}) via Razorpay to confirm: ${createdBooking.shortUrl}`
      : `Namaste ${createdBooking.guestName}! Your booking ${createdBooking.bookingCode} at Saguntara Homestay is confirmed.`;
    return `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(msg)}`;
  }

  const primaryCtaLabel = loading
    ? "Processing..."
    : paymentAction === "RAZORPAY_LINK"
      ? "Confirm & Generate Razorpay Link"
      : paymentAction === "PAID_NOW"
        ? "Confirm & Mark Advance Paid"
        : "Confirm Direct Walk-In";

  return (
    <form
      onSubmit={handleSubmit}
      className={
        compactDrawer
          ? "flex flex-col gap-4"
          : "space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      }
    >
      {/* 2-Step Progress Header */}
      <div className="flex items-center gap-2 rounded-xl bg-[#F5F5F4] p-1.5 text-xs font-semibold dark:bg-[#141210]">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex-1 rounded-lg px-3 py-1.5 transition ${
            step === 1
              ? "bg-white text-[#92400E] shadow-xs dark:bg-[#1C1917] dark:text-[#F59E0B]"
              : "text-stone-500 dark:text-[#A8A29E]"
          }`}
        >
          1. Guest &amp; Dates
        </button>
        <button
          type="button"
          onClick={() => void handleGoToStep2()}
          className={`flex-1 rounded-lg px-3 py-1.5 transition ${
            step === 2
              ? "bg-white text-[#92400E] shadow-xs dark:bg-[#1C1917] dark:text-[#F59E0B]"
              : "text-stone-500 dark:text-[#A8A29E]"
          }`}
        >
          2. Room Assignment &amp; Payment
        </button>
      </div>

      {/* STEP 1: GUEST & DATES */}
      {step === 1 && (
        <div className="space-y-4">
          {/* Guest Phone + Name */}
          <div className="space-y-3 rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] p-4 dark:border-[#292524] dark:bg-[#141210]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-[#92400E] dark:text-[#F59E0B]">
                Party / Guest Selection
              </span>
              {returningGuestInfo?.found && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  Returning Guest ({returningGuestInfo.previousStays} stay
                  {returningGuestInfo.previousStays > 1 ? "s" : ""})
                </span>
              )}
            </div>

            <CustomerSelect
              selectedCustomer={selectedCustomer}
              onSelect={(c) => {
                setSelectedCustomer(c);
                if (c) {
                  setGuestName(c.full_name);
                  setGuestPhone(c.phone);
                }
              }}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Phone Number *
                <input
                  type="tel"
                  required
                  placeholder="9876543210"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Guest Name *
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Adults
                <div className="mt-1 flex items-center justify-between rounded-lg border border-stone-300 bg-white px-2 py-1 dark:border-[#292524] dark:bg-[#1C1917]">
                  <button
                    type="button"
                    onClick={() => setAdults((a) => Math.max(1, a - 1))}
                    className="h-6 w-6 rounded bg-stone-100 text-xs font-bold dark:bg-[#292524]"
                  >
                    −
                  </button>
                  <span className="font-mono text-xs font-bold">{adults}</span>
                  <button
                    type="button"
                    onClick={() => setAdults((a) => Math.min(30, a + 1))}
                    className="h-6 w-6 rounded bg-stone-100 text-xs font-bold dark:bg-[#292524]"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Children
                <div className="mt-1 flex items-center justify-between rounded-lg border border-stone-300 bg-white px-2 py-1 dark:border-[#292524] dark:bg-[#1C1917]">
                  <button
                    type="button"
                    onClick={() => setChildren((c) => Math.max(0, c - 1))}
                    className="h-6 w-6 rounded bg-stone-100 text-xs font-bold dark:bg-[#292524]"
                  >
                    −
                  </button>
                  <span className="font-mono text-xs font-bold">{children}</span>
                  <button
                    type="button"
                    onClick={() => setChildren((c) => Math.min(20, c + 1))}
                    className="h-6 w-6 rounded bg-stone-100 text-xs font-bold dark:bg-[#292524]"
                  >
                    +
                  </button>
                </div>
              </div>

              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Source
                <select
                  value={source}
                  onChange={(e) =>
                    setSource(e.target.value as "WALK_IN" | "PHONE")
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                >
                  <option value="WALK_IN">Walk-In</option>
                  <option value="PHONE">Phone</option>
                </select>
              </label>
            </div>
          </div>

          {/* Stay Dates (DD/MM/YYYY) */}
          <div className="space-y-2.5 rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] p-4 dark:border-[#292524] dark:bg-[#141210]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[#92400E] dark:text-[#F59E0B]">
                Stay Dates
              </span>
              <div className="flex gap-1.5">
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCheckOutDate(addDaysIso(checkInDate, n))}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      nights === n
                        ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                        : "border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#A8A29E]"
                    }`}
                  >
                    {n} Night{n > 1 ? "s" : ""}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Check-in (DD/MM/YYYY)
                <DateInputDDMMYYYY
                  required
                  ariaLabel="Check-in Date"
                  value={checkInDate}
                  onChange={(nextIn) => {
                    setCheckInDate(nextIn);
                    if (checkOutDate <= nextIn) {
                      setCheckOutDate(addDaysIso(nextIn, 1));
                    }
                  }}
                  className="mt-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Check-out (DD/MM/YYYY)
                <DateInputDDMMYYYY
                  required
                  ariaLabel="Check-out Date"
                  min={addDaysIso(checkInDate, 1)}
                  value={checkOutDate}
                  onChange={(val) => setCheckOutDate(val)}
                  className="mt-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
            </div>
          </div>

          {/* Progressive Disclosure: Optional Details (+) */}
          <div className="rounded-xl border border-stone-200 bg-white dark:border-[#292524] dark:bg-[#141210]">
            <button
              type="button"
              onClick={() => setShowOptional((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-stone-700 dark:text-[#A8A29E]"
            >
              <span>Optional Details ({showOptional ? "−" : "+"})</span>
              <span className="text-[10px] font-normal text-stone-500">
                Extra Mattress, Deposit, Driver, Notes
              </span>
            </button>

            {showOptional && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-stone-200 p-3.5 sm:grid-cols-2 dark:border-[#292524]">
                <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                  Extra Mattress (₹500/nt)
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={extraMattressQty}
                    onChange={(e) => setExtraMattressQty(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#1C1917]"
                  />
                </label>
                <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                  Security Deposit (₹)
                  <input
                    type="number"
                    min={0}
                    value={securityDepositRupees}
                    onChange={(e) => setSecurityDepositRupees(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#1C1917]"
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
                  className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs sm:col-span-2 dark:border-[#292524] dark:bg-[#1C1917]"
                />
              </div>
            )}
          </div>

          {status && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {status}
            </p>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => void handleGoToStep2()}
              className="rounded-xl bg-[#92400E] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#B45309] dark:bg-[#F59E0B] dark:text-[#291300]"
            >
              Next: Select Available Rooms &rarr;
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: AVAILABLE ROOM ASSIGNMENT & PAYMENT */}
      {step === 2 && (
        <div className="space-y-4">
          {/* Step 1 Summary Pill */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] px-3.5 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]">
            <div>
              <span className="font-bold text-stone-900 dark:text-[#F5F5F4]">
                {guestName}
              </span>{" "}
              <span className="text-stone-500">
                &middot; {formatDateDDMMYYYY(checkInDate)} &rarr;{" "}
                {formatDateDDMMYYYY(checkOutDate)} ({nights}n) &middot;{" "}
                {adults}A{children > 0 ? `, ${children}C` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="font-semibold text-[#92400E] hover:underline dark:text-[#F59E0B]"
            >
              &larr; Edit Guest / Dates
            </button>
          </div>

          {/* Available Rooms Grid (Occupied rooms hidden!) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[#92400E] dark:text-[#F59E0B]">
                Available Rooms ({availableRooms.length})
              </span>
              {availableRooms.length > 0 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRoomIds(availableRooms.map((r) => r.id))
                    }
                    className="text-[11px] font-semibold text-amber-800 hover:underline dark:text-amber-400"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRoomIds([])}
                    className="text-[11px] font-semibold text-stone-500 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {loadingRooms ? (
              <div className="rounded-xl border border-stone-200 p-6 text-center text-xs text-stone-500">
                Checking live room availability...
              </div>
            ) : availableRooms.length === 0 ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center text-xs font-semibold text-red-800">
                No rooms are available for {formatDateDDMMYYYY(checkInDate)} to{" "}
                {formatDateDDMMYYYY(checkOutDate)}. Go back to adjust dates.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {availableRooms.map((r) => {
                  const checked = selectedRoomIds.includes(r.id);
                  const activeMode = roomModes[r.id] ?? r.category;
                  const activeRate =
                    activeMode === "NON_AC" &&
                    r.allow_ac_switch &&
                    r.non_ac_rate_paise
                      ? r.non_ac_rate_paise
                      : r.base_rate_paise;
                  const baseCap = r.base_capacity ?? 2;
                  const maxCap = r.max_capacity ?? 3;
                  const extraBedCount = Math.max(0, maxCap - baseCap);

                  return (
                    <div
                      key={r.id}
                      onClick={() => toggleRoomSelection(r.id)}
                      className={`flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-3.5 text-left transition ${
                        checked
                          ? "border-2 border-[#92400E] bg-amber-50/70 shadow-xs dark:border-[#F59E0B] dark:bg-[#292524]"
                          : "border-stone-200 bg-white hover:border-amber-400 dark:border-[#292524] dark:bg-[#141210]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? "border-[#92400E] bg-[#92400E] text-white dark:border-[#F59E0B] dark:bg-[#F59E0B] dark:text-[#291300]"
                                : "border-stone-300 bg-white"
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <div>
                            <p className="text-xs font-bold text-stone-900 dark:text-[#F5F5F4]">
                              #{r.room_number} {r.name}
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-[#A8A29E]">
                              {r.room_category ?? "Standard"} &middot; Max{" "}
                              {maxCap} Adults
                              {extraBedCount > 0 && r.extra_bed_allowed !== false
                                ? ` - ${extraBedCount} Extra Bed`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 font-mono text-xs font-bold text-[#92400E] dark:text-[#F59E0B]">
                          {formatInr(activeRate)}/nt
                        </span>
                      </div>

                      {r.allow_ac_switch && r.non_ac_rate_paise && (
                        <div
                          className="flex gap-1.5 border-t border-stone-200 pt-2 dark:border-[#292524]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setRoomModes((prev) => ({
                                ...prev,
                                [r.id]: "AC",
                              }))
                            }
                            className={`flex-1 rounded-md px-2 py-1 text-[10px] font-bold ${
                              activeMode === "AC"
                                ? "bg-sky-700 text-white"
                                : "bg-stone-100 text-stone-700 dark:bg-[#1C1917] dark:text-[#A8A29E]"
                            }`}
                          >
                            AC ({formatInr(r.base_rate_paise)})
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRoomModes((prev) => ({
                                ...prev,
                                [r.id]: "NON_AC",
                              }))
                            }
                            className={`flex-1 rounded-md px-2 py-1 text-[10px] font-bold ${
                              activeMode === "NON_AC"
                                ? "bg-emerald-700 text-white"
                                : "bg-stone-100 text-stone-700 dark:bg-[#1C1917] dark:text-[#A8A29E]"
                            }`}
                          >
                            Non-AC ({formatInr(r.non_ac_rate_paise)})
                          </button>
                        </div>
                      )}

                      {checked && (
                        <div
                          className="space-y-1.5 border-t border-amber-200 pt-2 dark:border-[#292524]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between text-[10px] font-semibold text-stone-500 dark:text-[#A8A29E]">
                            <span>Room Dates (Optional Override)</span>
                            {roomDates[r.id] && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRoomDates((prev) => {
                                    const next = { ...prev };
                                    delete next[r.id];
                                    return next;
                                  })
                                }
                                className="text-amber-700 hover:underline dark:text-amber-400"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <DateInputDDMMYYYY
                              value={roomDates[r.id]?.checkInDate ?? checkInDate}
                              onChange={(val) =>
                                setRoomDates((prev) => ({
                                  ...prev,
                                  [r.id]: {
                                    checkInDate: val,
                                    checkOutDate:
                                      prev[r.id]?.checkOutDate ?? checkOutDate,
                                  },
                                }))
                              }
                              className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-[10px] dark:border-[#292524] dark:bg-[#1C1917]"
                            />
                            <DateInputDDMMYYYY
                              value={roomDates[r.id]?.checkOutDate ?? checkOutDate}
                              onChange={(val) =>
                                setRoomDates((prev) => ({
                                  ...prev,
                                  [r.id]: {
                                    checkInDate:
                                      prev[r.id]?.checkInDate ?? checkInDate,
                                    checkOutDate: val,
                                  },
                                }))
                              }
                              className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-[10px] dark:border-[#292524] dark:bg-[#1C1917]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Capacity Warning */}
          {capacityExceeded && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Capacity warning: <strong>{totalGuests}</strong> guests entered (
                {adults}A + {children}C), but selected room(s) support max{" "}
                <strong>{combinedMaxCapacity}</strong> guests. Select another
                room or adjust guest count.
              </span>
            </div>
          )}

          {/* 3-Way Payment Action */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wide text-[#92400E] dark:text-[#F59E0B]">
              Payment &amp; Confirmation
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  {
                    key: "RAZORPAY_LINK",
                    title: "Razorpay 50% Link",
                    desc: "Pending Advance · Share link",
                  },
                  {
                    key: "PAID_NOW",
                    title: "Paid Now (UPI / Cash)",
                    desc: "Collect advance & Confirm",
                  },
                  {
                    key: "WALK_IN_DIRECT",
                    title: "Walk-In (No Advance)",
                    desc: "Direct Check-In · ₹0 advance",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPaymentAction(opt.key)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    paymentAction === opt.key
                      ? "border-2 border-[#92400E] bg-amber-50 dark:border-[#F59E0B] dark:bg-[#292524]"
                      : "border-stone-200 bg-white hover:border-amber-400 dark:border-[#292524] dark:bg-[#141210]"
                  }`}
                >
                  <div className="text-xs font-bold text-stone-900 dark:text-[#F5F5F4]">
                    {opt.title}
                  </div>
                  <div className="mt-0.5 text-[10px] text-stone-500 dark:text-[#A8A29E]">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>

            {paymentAction === "PAID_NOW" && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                  Payment Mode
                  <select
                    value={manualPaymentMode}
                    onChange={(e) =>
                      setManualPaymentMode(e.target.value as "UPI_QR" | "CASH")
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#1C1917]"
                  >
                    <option value="UPI_QR">UPI QR</option>
                    <option value="CASH">Cash</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                  <div className="flex items-center justify-between gap-1">
                    <span>Advance Amount (₹)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setManualAdvanceRupees(
                          String(Math.round(estimatedHalfAdvancePaise / 100))
                        )
                      }
                      className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-200"
                    >
                      50%: {formatInr(estimatedHalfAdvancePaise)}
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder={String(
                      Math.round(estimatedHalfAdvancePaise / 100)
                    )}
                    value={manualAdvanceRupees}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) =>
                      setManualAdvanceRupees(
                        e.target.value.replace(/[^0-9]/g, "")
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-[#292524] dark:bg-[#1C1917]"
                  />
                </label>
              </div>
            )}
          </div>

          {status && (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <p className="font-semibold">{status}</p>
              {createdBooking && (
                <div className="flex flex-wrap gap-2">
                  {createdBooking.shortUrl && (
                    <a
                      href={buildWhatsAppLinkUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      Send Link on WhatsApp
                    </a>
                  )}
                  <Link
                    href={`/dashboard/bookings/${createdBooking.id}/bill`}
                    className="inline-flex items-center rounded-lg bg-[#92400E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#B45309]"
                  >
                    Open POS Bill
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Sticky Modal Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E5E4] pt-3 dark:border-[#292524]">
            <div className="text-xs">
              <div className="text-stone-600 dark:text-[#A8A29E]">
                Stay ({nights}n, {selectedRoomIds.length}r):{" "}
                <strong className="font-mono text-stone-900 dark:text-[#F5F5F4]">
                  {formatInr(estimatedTotalPaise)}
                </strong>
              </div>
              <div className="text-[#92400E] dark:text-[#F59E0B]">
                Advance:{" "}
                <strong className="font-mono text-sm">
                  {formatInr(effectiveAdvancePaise)}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-[#292524] dark:text-[#A8A29E]"
              >
                &larr; Back
              </button>
              <button
                type="submit"
                disabled={loading || selectedRoomIds.length === 0}
                className="rounded-xl bg-[#92400E] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#B45309] disabled:opacity-60 dark:bg-[#F59E0B] dark:text-[#291300]"
              >
                {primaryCtaLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
