"use client";

import { useState } from "react";
import { formatInr } from "@/services/pricing";

export interface ProfitSummary {
  room_revenue_paise: number;
  food_revenue_paise: number;
  total_revenue_paise: number;
  total_expenses_paise: number;
  net_profit_paise: number;
}

export default function ProfitReportClient({
  initialStartDate,
  initialEndDate,
  initialSummary,
}: {
  initialStartDate: string;
  initialEndDate: string;
  initialSummary: ProfitSummary;
}) {
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [summary, setSummary] = useState<ProfitSummary>(initialSummary);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ startDate, endDate });
      const res = await fetch(`/api/dashboard/profit?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to fetch profit report");
      } else {
        setSummary(data.summary);
      }
    } catch {
      setError("Network error fetching profit report");
    } finally {
      setLoading(false);
    }
  }

  const bars = [
    {
      label: "Room Revenue",
      value: summary.room_revenue_paise,
      color: "#92400e",
    },
    {
      label: "Malvani Food",
      value: summary.food_revenue_paise,
      color: "#d97706",
    },
    {
      label: "Expenses",
      value: summary.total_expenses_paise,
      color: "#dc2626",
    },
    {
      label: "Net Profit",
      value: Math.max(0, summary.net_profit_paise),
      color: "#059669",
    },
  ];

  const maxVal = Math.max(1, ...bars.map((b) => b.value));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Owner Revenue, Expense &amp; Net Profit Report
        </h1>
        <p className="text-sm text-stone-600">
          Date-range financial performance (restricted to owner role).
        </p>
      </div>

      <form
        onSubmit={handleFilter}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
      >
        <label className="text-xs font-medium text-stone-700">
          Start Date
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
            className="mt-1 block rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-stone-700">
          End Date
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
            className="mt-1 block rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
        >
          {loading ? "Loading..." : "Update Report"}
        </button>
      </form>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">Room Revenue</p>
          <p className="mt-1 text-xl font-bold text-stone-900">
            {formatInr(summary.room_revenue_paise)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">Food Revenue</p>
          <p className="mt-1 text-xl font-bold text-stone-900">
            {formatInr(summary.food_revenue_paise)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">Total Expenses</p>
          <p className="mt-1 text-xl font-bold text-red-700">
            {formatInr(summary.total_expenses_paise)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">Net Profit</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            {formatInr(summary.net_profit_paise)}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-stone-900">
          Revenue vs Expense Breakdown
        </h2>
        <div className="mt-4 space-y-3">
          {bars.map((bar) => {
            const pct = Math.round((bar.value / maxVal) * 100);
            return (
              <div key={bar.label} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-stone-700">
                  <span>{bar.label}</span>
                  <span>{formatInr(bar.value)}</span>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: bar.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
