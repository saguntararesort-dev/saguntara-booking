"use client";

import { useState } from "react";
import { formatInr } from "@/services/pricing";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";

export interface ProfitSummary {
  room_revenue_paise: number;
  food_revenue_paise: number;
  total_revenue_paise: number;
  total_expenses_paise: number;
  net_profit_paise: number;
  malvani_food_paise?: number;
  retail_items_paise?: number;
  per_kg_cooking_paise?: number;
  total_billed_paise?: number;
  advance_collected_paise?: number;
  pending_balance_paise?: number;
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

  async function fetchRange(s: string, e: string) {
    setStartDate(s);
    setEndDate(e);
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ startDate: s, endDate: e });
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

  async function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    await fetchRange(startDate, endDate);
  }

  function exportReportCsv() {
    const rows = [
      ["Metric", "Amount (INR)"],
      ["Room Bookings Revenue", (summary.room_revenue_paise / 100).toFixed(2)],
      ["Malvani Food Revenue", ((summary.malvani_food_paise ?? summary.food_revenue_paise) / 100).toFixed(2)],
      ["Retail Items Revenue", ((summary.retail_items_paise ?? 0) / 100).toFixed(2)],
      ["Per-Kg Cooking Revenue", ((summary.per_kg_cooking_paise ?? 0) / 100).toFixed(2)],
      ["Total Expenses", (summary.total_expenses_paise / 100).toFixed(2)],
      ["Net Profit", (summary.net_profit_paise / 100).toFixed(2)],
      ["Total Billed", ((summary.total_billed_paise ?? 0) / 100).toFixed(2)],
      ["Advance Collected", ((summary.advance_collected_paise ?? 0) / 100).toFixed(2)],
      ["Pending Balance", ((summary.pending_balance_paise ?? 0) / 100).toFixed(2)],
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `saguntara-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Reports &amp; Analytics Dashboard
          </h1>
          <p className="text-sm text-stone-600">
            Daily, weekly &amp; monthly revenue breakdown and payment status
            (owner-only).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              void fetchRange(today, today);
            }}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              const weekAgo = new Date(Date.now() - 6 * 86400000)
                .toISOString()
                .slice(0, 10);
              void fetchRange(weekAgo, today);
            }}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              void fetchRange(`${today.slice(0, 7)}-01`, today);
            }}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            This Month
          </button>
          <button
            type="button"
            onClick={exportReportCsv}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
          >
            Export CSV
          </button>
        </div>
      </div>

      <form
        onSubmit={handleFilter}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
      >
        <label className="text-xs font-medium text-stone-700">
          Start Date (DD/MM/YYYY)
          <DateInputDDMMYYYY
            ariaLabel="Start Date"
            value={startDate}
            onChange={(val) => setStartDate(val)}
            required
            className="mt-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-stone-700">
          End Date (DD/MM/YYYY)
          <DateInputDDMMYYYY
            ariaLabel="End Date"
            value={endDate}
            onChange={(val) => setEndDate(val)}
            required
            className="mt-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-stone-900">
            Category Revenue Breakdown
          </h2>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <span>Room Bookings</span>
              <strong className="font-mono">
                {formatInr(summary.room_revenue_paise)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Malvani Food</span>
              <strong className="font-mono">
                {formatInr(
                  summary.malvani_food_paise ?? summary.food_revenue_paise
                )}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Retail Items</span>
              <strong className="font-mono">
                {formatInr(summary.retail_items_paise ?? 0)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Per-Kg Cooking Charges</span>
              <strong className="font-mono">
                {formatInr(summary.per_kg_cooking_paise ?? 0)}
              </strong>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-stone-900">
            Payment Status Tracking
          </h2>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <span>Total Billed</span>
              <strong className="font-mono">
                {formatInr(summary.total_billed_paise ?? 0)}
              </strong>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Advance / Payments Collected</span>
              <strong className="font-mono">
                {formatInr(summary.advance_collected_paise ?? 0)}
              </strong>
            </div>
            <div className="flex justify-between text-amber-800">
              <span>Pending Balance</span>
              <strong className="font-mono">
                {formatInr(summary.pending_balance_paise ?? 0)}
              </strong>
            </div>
          </div>
        </section>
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
