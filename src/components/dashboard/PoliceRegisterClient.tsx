"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Printer, ShieldAlert } from "lucide-react";
import { formatDateDDMMYYYY } from "@/lib/date";
import type { PoliceRegisterRow } from "@/services/billing";

export interface ActiveBookingKycItem {
  bookingId: string;
  bookingCode: string;
  bookingGuestName: string;
  guestPhone: string;
  roomNumber: string;
  roomName: string;
  checkInDate: string;
  checkOutDate: string;
  status: string;
  existingKyc: {
    id: string;
    idType: "AADHAAR" | "PASSPORT" | "DRIVING_LICENSE" | "VOTER_ID";
    idNumberMasked: string;
    idHolderName: string;
    address: string;
    city: string;
    state: string;
    age: number;
    gender: "MALE" | "FEMALE" | "OTHER";
    comingFrom: string;
    goingTo: string;
    purposeOfVisit: string;
    verificationStatus: string;
    nameMismatchWarning: boolean;
  } | null;
}

export default function PoliceRegisterClient({
  rows,
  activeGuests = [],
}: {
  rows: PoliceRegisterRow[];
  activeGuests?: ActiveBookingKycItem[];
}) {
  const router = useRouter();
  const [modalTarget, setModalTarget] = useState<ActiveBookingKycItem | null>(
    null
  );
  const [idType, setIdType] = useState<
    "AADHAAR" | "PASSPORT" | "DRIVING_LICENSE" | "VOTER_ID"
  >("AADHAAR");
  const [idNumber, setIdNumber] = useState("");
  const [idHolderName, setIdHolderName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Sindhudurg");
  const [stateVal, setStateVal] = useState("Maharashtra");
  const [age, setAge] = useState("30");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");
  const [comingFrom, setComingFrom] = useState("Mumbai");
  const [goingTo, setGoingTo] = useState("Home");
  const [purposeOfVisit, setPurposeOfVisit] = useState("Tourism");
  const [mismatchAction, setMismatchAction] = useState<
    "NONE" | "CONFIRM_ACCOMPANYING" | "SYNC_TO_BOOKING"
  >("NONE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  function openKycModal(guest: ActiveBookingKycItem) {
    setModalTarget(guest);
    setError(null);
    if (guest.existingKyc) {
      setIdType(guest.existingKyc.idType);
      setIdNumber(guest.existingKyc.idNumberMasked);
      setIdHolderName(guest.existingKyc.idHolderName);
      setAddress(guest.existingKyc.address);
      setCity(guest.existingKyc.city);
      setStateVal(guest.existingKyc.state);
      setAge(String(guest.existingKyc.age));
      setGender(guest.existingKyc.gender);
      setComingFrom(guest.existingKyc.comingFrom);
      setGoingTo(guest.existingKyc.goingTo);
      setPurposeOfVisit(guest.existingKyc.purposeOfVisit);
      setMismatchAction(
        guest.existingKyc.nameMismatchWarning ? "CONFIRM_ACCOMPANYING" : "NONE"
      );
    } else {
      setIdType("AADHAAR");
      setIdNumber("");
      setIdHolderName(guest.bookingGuestName);
      setAddress("");
      setCity("Sindhudurg");
      setStateVal("Maharashtra");
      setAge("30");
      setGender("MALE");
      setComingFrom("Mumbai");
      setGoingTo("Home");
      setPurposeOfVisit("Tourism");
      setMismatchAction("NONE");
    }
  }

  const namesDiffer =
    Boolean(modalTarget) &&
    idHolderName.trim().length > 0 &&
    idHolderName.trim().toLowerCase() !==
      (modalTarget?.bookingGuestName ?? "").trim().toLowerCase();

  async function submitKyc(
    e: React.FormEvent,
    overrideAction?: "CONFIRM_ACCOMPANYING" | "SYNC_TO_BOOKING"
  ) {
    e.preventDefault();
    if (!modalTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/police-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: modalTarget.bookingId,
          kycId: modalTarget.existingKyc?.id,
          idType,
          idNumber,
          idHolderName,
          address,
          city,
          state: stateVal,
          age: Math.max(1, Number(age) || 30),
          gender,
          comingFrom,
          goingTo,
          purposeOfVisit,
          mismatchAction: overrideAction ?? mismatchAction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save ID details");
        return;
      }
      setModalTarget(null);
      router.refresh();
    } catch {
      setError("Network error saving ID details.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 dark:text-[#F5F5F4]">
            Police Station Guest Register
          </h1>
          <p className="text-sm text-stone-600 dark:text-[#A8A29E]">
            Verify guest IDs for today&apos;s check-ins &amp; active stays, and
            export daily police register.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/dashboard/police-register?format=csv"
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
          >
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#92400E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] dark:bg-[#F59E0B] dark:text-[#291300]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Export Police Register</span>
          </button>
        </div>
      </div>

      {/* Quick Access: Today's Check-Ins & Active Guests */}
      <section className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm print:hidden dark:border-[#292524] dark:bg-[#1C1917]">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-stone-900 dark:text-[#F5F5F4]">
            Today&apos;s Check-Ins &amp; Active Guests ({activeGuests.length})
          </h2>
          <span className="text-xs text-stone-500 dark:text-[#A8A29E]">
            1-click ID entry &amp; name verification
          </span>
        </div>

        {activeGuests.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-xs text-stone-500">
            No confirmed or checked-in guests right now.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {activeGuests.map((g) => {
              const isToday = g.checkInDate === todayIso;
              const kyc = g.existingKyc;
              return (
                <div
                  key={g.bookingId}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] p-3.5 dark:border-[#292524] dark:bg-[#141210]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#92400E] dark:text-[#F59E0B]">
                          {g.bookingCode}
                        </span>
                        {isToday && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                            Today
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-stone-900 dark:text-[#F5F5F4]">
                        {g.bookingGuestName}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-[#A8A29E]">
                        Room {g.roomNumber} &middot;{" "}
                        {formatDateDDMMYYYY(g.checkInDate)} &rarr;{" "}
                        {formatDateDDMMYYYY(g.checkOutDate)}
                      </p>
                    </div>

                    {!kyc ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        KYC Pending
                      </span>
                    ) : kyc.nameMismatchWarning ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                        <ShieldAlert className="h-3 w-3" />
                        Mismatch
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-stone-200 pt-2.5 dark:border-[#292524]">
                    <span className="text-[11px] text-stone-500">
                      {kyc
                        ? `${kyc.idType}: ${kyc.idNumberMasked}`
                        : g.guestPhone}
                    </span>
                    <button
                      type="button"
                      onClick={() => openKycModal(g)}
                      className="rounded-lg bg-[#92400E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B45309] dark:bg-[#F59E0B] dark:text-[#291300]"
                    >
                      {kyc ? "Edit ID" : "Enter ID"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Printable Standard Daily Guest Register Table */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-sm print:border-0 print:p-0 print:shadow-none dark:border-[#292524] dark:bg-[#1C1917]">
        <div className="mb-3 hidden border-b border-stone-300 pb-2 print:block">
          <h2 className="text-lg font-bold">
            Saguntara Beach Homestay — Daily Police Guest Register
          </h2>
          <p className="text-xs text-stone-600">
            Printed on {formatDateDDMMYYYY(todayIso)}
          </p>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 uppercase text-stone-500 dark:border-[#292524] dark:text-[#A8A29E]">
            <tr>
              <th className="py-2 pr-3">Booking</th>
              <th className="py-2 pr-3">Room</th>
              <th className="py-2 pr-3">Name on ID</th>
              <th className="py-2 pr-3">Age/Gender</th>
              <th className="py-2 pr-3">Phone</th>
              <th className="py-2 pr-3">Address</th>
              <th className="py-2 pr-3">ID Proof</th>
              <th className="py-2 pr-3">Purpose</th>
              <th className="py-2 pr-3">Verification</th>
              <th className="py-2">Stay Dates</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-[#292524]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-6 text-center text-stone-500">
                  No KYC records submitted yet.
                </td>
              </tr>
            ) : (
              rows.map((r, idx) => (
                <tr key={`${r.bookingCode}-${idx}`}>
                  <td className="py-2 pr-3 font-mono">{r.bookingCode}</td>
                  <td className="py-2 pr-3">{r.roomNumber}</td>
                  <td className="py-2 pr-3 font-medium">
                    {r.idHolderName || r.fullName}
                  </td>
                  <td className="py-2 pr-3">
                    {r.age} / {r.gender}
                  </td>
                  <td className="py-2 pr-3">{r.phone}</td>
                  <td className="py-2 pr-3">
                    {r.address}, {r.city}, {r.state}
                  </td>
                  <td className="py-2 pr-3 font-mono">
                    {r.idType}: {r.idNumberMasked}
                  </td>
                  <td className="py-2 pr-3">{r.purposeOfVisit}</td>
                  <td className="py-2 pr-3">
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          r.verificationStatus === "VERIFIED"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.verificationStatus === "FLAGGED"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {r.verificationStatus ?? "PENDING"}
                      </span>
                      {r.nameMismatchWarning && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          Name Mismatch
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2 font-mono">
                    {formatDateDDMMYYYY(r.checkInDate)} to{" "}
                    {formatDateDDMMYYYY(r.checkOutDate)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ID Entry & Name Match Verification Modal */}
      {modalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 print:hidden"
          onClick={() => setModalTarget(null)}
        >
          <form
            onSubmit={(e) => void submitKyc(e)}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 text-stone-900 shadow-2xl dark:bg-[#1C1917] dark:text-[#F5F5F4]"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3 dark:border-[#292524]">
              <div>
                <h3 className="font-headline text-lg font-bold">
                  Guest ID Entry — {modalTarget.bookingCode}
                </h3>
                <p className="text-xs text-stone-500 dark:text-[#A8A29E]">
                  Booking Guest: <strong>{modalTarget.bookingGuestName}</strong>{" "}
                  &middot; Room {modalTarget.roomNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                ID Type *
                <select
                  value={idType}
                  onChange={(e) =>
                    setIdType(
                      e.target.value as
                        | "AADHAAR"
                        | "PASSPORT"
                        | "DRIVING_LICENSE"
                        | "VOTER_ID"
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                >
                  <option value="AADHAAR">Aadhaar Card</option>
                  <option value="PASSPORT">Passport</option>
                  <option value="DRIVING_LICENSE">Driving License</option>
                  <option value="VOTER_ID">Voter ID</option>
                </select>
              </label>

              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                ID Number *
                <input
                  type="text"
                  required
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="e.g. 1234 5678 9012"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
              Full Name as printed on ID *
              <input
                type="text"
                required
                value={idHolderName}
                onChange={(e) => setIdHolderName(e.target.value)}
                placeholder="Exact name on Aadhaar / Passport"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
            </label>

            {/* Name Match Verification Inline Alert */}
            {namesDiffer && (
              <div className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    ID name differs from booking name &mdash; please verify or
                    update primary guest.
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={(e) =>
                      void submitKyc(e, "CONFIRM_ACCOMPANYING")
                    }
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                      mismatchAction === "CONFIRM_ACCOMPANYING"
                        ? "bg-amber-800 text-white"
                        : "border border-amber-400 bg-white text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    Confirm Accompanying Guest
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={(e) => void submitKyc(e, "SYNC_TO_BOOKING")}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                  >
                    Sync ID Name to Booking
                  </button>
                </div>
              </div>
            )}

            <label className="block text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
              Permanent Address *
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Street / Locality"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                City
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                State
                <input
                  type="text"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Purpose of Visit *
                <select
                  value={purposeOfVisit}
                  onChange={(e) => setPurposeOfVisit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                >
                  <option value="Tourism">Tourism</option>
                  <option value="Family Visit">Family Visit</option>
                  <option value="Business">Business</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Age
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Gender
                <select
                  value={gender}
                  onChange={(e) =>
                    setGender(e.target.value as "MALE" | "FEMALE" | "OTHER")
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Coming From
                <input
                  type="text"
                  value={comingFrom}
                  onChange={(e) => setComingFrom(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>
              <label className="text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
                Going To
                <input
                  type="text"
                  value={goingTo}
                  onChange={(e) => setGoingTo(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-stone-200 pt-3 dark:border-[#292524]">
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#92400E] px-5 py-2 text-xs font-bold text-white hover:bg-[#B45309] disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save ID Details"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
