"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateDDMMYYYY } from "@/lib/date";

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
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">
            Room &times; Date Tape Chart &amp; Housekeeping
          </h2>
          <p className="text-xs text-stone-500">
            Tap any room&apos;s housekeeping badge to cycle Clean &rarr; Dirty
            &rarr; Inspecting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-stone-300 px-2.5 py-1.5"
          />
          <select
            value={daysCount}
            onChange={(e) => setDaysCount(Number(e.target.value))}
            className="rounded-lg border border-stone-300 px-2.5 py-1.5"
          >
            <option value={7}>7 Days</option>
            <option value={14}>14 Days</option>
            <option value={30}>30 Days</option>
          </select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
          CONFIRMED
        </span>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
          CHECKED IN
        </span>
        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-800">
          PENDING PAYMENT
        </span>
        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-stone-700">
          OTA BLOCKED
        </span>
        <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-stone-600">
          AVAILABLE
        </span>
      </div>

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
                      const ota = !activeBooking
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
                            ? "bg-emerald-100 text-emerald-900"
                            : activeBooking.status === "PENDING_PAYMENT"
                              ? "bg-sky-100 text-sky-900"
                              : "bg-amber-100 text-amber-900";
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
