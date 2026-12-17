"use client";

import { formatDateDDMMYYYY } from "@/lib/date";
import type { PoliceRegisterRow } from "@/services/billing";

export default function PoliceRegisterClient({
  rows,
}: {
  rows: PoliceRegisterRow[];
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Police Station Guest Register
          </h1>
          <p className="text-sm text-stone-600">
            Export 1-click CSV or print/save PDF for statutory local police
            submission.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/dashboard/police-register?format=csv"
            className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
          >
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-100"
          >
            Print / Save PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 uppercase text-stone-500">
            <tr>
              <th className="py-2 pr-3">Booking</th>
              <th className="py-2 pr-3">Room</th>
              <th className="py-2 pr-3">Guest Name</th>
              <th className="py-2 pr-3">Age/Gender</th>
              <th className="py-2 pr-3">Phone</th>
              <th className="py-2 pr-3">Address</th>
              <th className="py-2 pr-3">ID Proof</th>
              <th className="py-2 pr-3">Verification</th>
              <th className="py-2 pr-3">From &rarr; To</th>
              <th className="py-2">Stay Dates</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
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
                  <td className="py-2 pr-3 font-medium">{r.fullName}</td>
                  <td className="py-2 pr-3">
                    {r.age} / {r.gender}
                  </td>
                  <td className="py-2 pr-3">{r.phone}</td>
                  <td className="py-2 pr-3">
                    {r.address}, {r.city}, {r.state}
                  </td>
                  <td className="py-2 pr-3">
                    {r.idType}: {r.idNumberMasked}
                  </td>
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
                  <td className="py-2 pr-3">
                    {r.comingFrom} &rarr; {r.goingTo}
                  </td>
                  <td className="py-2">
                    {formatDateDDMMYYYY(r.checkInDate)} to{" "}
                    {formatDateDDMMYYYY(r.checkOutDate)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
