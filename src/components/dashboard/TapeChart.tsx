"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Settings } from "lucide-react";
import { formatDateDDMMYYYY } from "@/lib/date";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";

export interface TapeChartRoom {
  id: string;
  name: string;
  room_number: string;
  housekeeping_status: "CLEAN" | "DIRTY" | "INSPECTING";
}

export interface TapeChartBookingBlock {
  bookingId: string;
  bookingCode: string;
  guestName: string;
  roomId: string;
  checkInDate: string;
  checkOutDate: string;
  status: string;
}

export interface TapeChartOtaBlock {
  id: string;
  roomId: string;
  source: string;
  summary: string | null;
  startDate: string;
  endDate: string;
}

const NEXT_HOUSEKEEPING: Record<
  "CLEAN" | "DIRTY" | "INSPECTING",
  "CLEAN" | "DIRTY" | "INSPECTING"
> = {
  CLEAN: "DIRTY",
  DIRTY: "INSPECTING",
  INSPECTING: "CLEAN",
};

const HOUSEKEEPING_BADGE: Record<
  "CLEAN" | "DIRTY" | "INSPECTING",
  { label: string; cls: string }
> = {
  CLEAN: { label: "Clean", cls: "bg-emerald-100 text-emerald-800" },
  DIRTY: { label: "Dirty", cls: "bg-red-100 text-red-800" },
  INSPECTING: { label: "Inspecting", cls: "bg-amber-100 text-amber-900" },
};

function buildDateRange(startIso: string, days: number): string[] {
  const [y, m, d] = startIso.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < days; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

export default function TapeChart({
  rooms,
  bookings,
  otaBlocks,
}: {
  rooms: TapeChartRoom[];
  bookings: TapeChartBookingBlock[];
  otaBlocks: TapeChartOtaBlock[];
}) {
  const router = useRouter();
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [daysCount, setDaysCount] = useState(14);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [showOtaBlocks, setShowOtaBlocks] = useState(true);
  const [localHousekeeping, setLocalHousekeeping] = useState<
    Record<string, "CLEAN" | "DIRTY" | "INSPECTING">
  >({});

  const dates = useMemo(
    () => buildDateRange(startDate, daysCount),
    [startDate, daysCount]
  );

  async function cycleHousekeeping(room: TapeChartRoom) {
    const current =
      localHousekeeping[room.id] ?? room.housekeeping_status ?? "CLEAN";
    const next = NEXT_HOUSEKEEPING[current];
    setLocalHousekeeping((prev) => ({ ...prev, [room.id]: next }));

    await fetch("/api/dashboard/housekeeping", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: room.id, status: next }),
    });
    router.refresh();
  }

  return (
    <section className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm dark:border-[#292524] dark:bg-[#1C1917]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
            Room &times; Date Tape Chart &amp; Housekeeping
          </h2>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            Tap any room&apos;s housekeeping badge to cycle Clean &rarr; Dirty
            &rarr; Inspecting.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2 text-xs">
          <div className="w-36">
            <DateInputDDMMYYYY
              ariaLabel="Tape chart start date"
              value={startDate}
              onChange={(val) => setStartDate(val)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
            />
          </div>
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 dark:border-[#292524] dark:bg-[#141210]">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDaysCount(d)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  daysCount === d
                    ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                    : "text-stone-600 hover:text-stone-900 dark:text-[#A8A29E]"
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPrefsOpen((prev) => !prev)}
            aria-label="Chart preferences"
            title="Chart preferences"
            className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100 dark:border-[#292524] dark:text-[#A8A29E] dark:hover:bg-[#292524]"
          >
            <Settings className="h-4 w-4" />
          </button>

          {prefsOpen && (
            <div className="absolute right-0 top-10 z-20 w-56 space-y-2 rounded-xl border border-stone-200 bg-white p-3 shadow-xl dark:border-[#292524] dark:bg-[#1C1917]">
              <p className="text-[11px] font-bold uppercase text-stone-500">
                Chart Preferences
              </p>
              <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-[#F5F5F4]">
                <input
                  type="checkbox"
                  checked={showLegend}
                  onChange={(e) => setShowLegend(e.target.checked)}
                />
                Show Status Legend
              </label>
              <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-[#F5F5F4]">
                <input
                  type="checkbox"
                  checked={showOtaBlocks}
                  onChange={(e) => setShowOtaBlocks(e.target.checked)}
                />
                Show OTA iCal Blocks
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      {showLegend && (
        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
            CONFIRMED
          </span>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-800">
            CHECKED IN
          </span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
            PENDING ADVANCE
          </span>
          <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-stone-700">
            OTA BLOCKED
          </span>
          <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-stone-600">
            AVAILABLE
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50">
              <th className="sticky left-0 z-10 min-w-44 bg-stone-50 px-3 py-2 font-semibold text-stone-700">
                Room &amp; Status
              </th>
              {dates.map((iso) => (
                <th
                  key={iso}
                  className="min-w-14 px-1.5 py-2 text-center font-mono text-[10px] font-semibold text-stone-600"
                >
                  {formatDateDDMMYYYY(iso).slice(0, 5)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rooms.length === 0 ? (
              <tr>
                <td
                  colSpan={dates.length + 1}
                  className="px-3 py-6 text-center text-stone-500"
                >
                  No rooms configured yet. Add rooms in Settings &amp; Master.
                </td>
              </tr>
            ) : (
              rooms.map((room) => {
                const hk =
                  localHousekeeping[room.id] ??
                  room.housekeeping_status ??
                  "CLEAN";
                const hkBadge = HOUSEKEEPING_BADGE[hk];
                return (
                  <tr key={room.id}>
                    <td className="sticky left-0 z-10 bg-white px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-stone-900">
                          #{room.room_number} {room.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => void cycleHousekeeping(room)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${hkBadge.cls}`}
                        >
                          {hkBadge.label}
                        </button>
                      </div>
                    </td>
                    {dates.map((iso) => {
                      const activeBooking = bookings.find(
                        (b) =>
                          b.roomId === room.id &&
                          b.status !== "CANCELLED" &&
                          b.status !== "CHECKED_OUT" &&
                          iso >= b.checkInDate &&
                          iso < b.checkOutDate
                      );
                      const ota =
                        !activeBooking && showOtaBlocks
                          ? otaBlocks.find(
                              (o) =>
                                o.roomId === room.id &&
                                iso >= o.startDate &&
                                iso < o.endDate
                            )
                          : null;

                      if (activeBooking) {
                        const cellCls =
                          activeBooking.status === "CHECKED_IN"
                            ? "bg-sky-100 text-sky-900"
                            : activeBooking.status === "PENDING_PAYMENT"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900";
                        return (
                          <td key={iso} className="p-0.5">
                            <Link
                              href={`/dashboard/bookings/${activeBooking.bookingId}/bill`}
                              title={`${activeBooking.guestName} (${activeBooking.bookingCode})`}
                              className={`block truncate rounded px-1 py-1.5 text-center text-[10px] font-bold ${cellCls}`}
                            >
                              {activeBooking.guestName.split(" ")[0]}
                            </Link>
                          </td>
                        );
                      }

                      if (ota) {
                        return (
                          <td key={iso} className="p-0.5">
                            <span
                              title={ota.summary ?? ota.source}
                              className="block truncate rounded bg-stone-200 px-1 py-1.5 text-center text-[10px] font-semibold text-stone-700"
                            >
                              {ota.source}
                            </span>
                          </td>
                        );
                      }

                      return (
                        <td key={iso} className="p-0.5">
                          <span className="block rounded bg-stone-50 py-1.5 text-center text-[10px] text-stone-400">
                            —
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
