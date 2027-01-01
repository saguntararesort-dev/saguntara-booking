"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Printer } from "lucide-react";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";
import type {
  computeVyaparFinanceReport,
  allocateProfitToBuckets,
  ProfitBucketCategory,
} from "@/services/finance-reports";

export type VyaparReport = ReturnType<typeof computeVyaparFinanceReport>;
export type BucketAllocation = ReturnType<typeof allocateProfitToBuckets>;

type TabKey =
  | "OVERVIEW"
  | "PRODUCTS"
  | "PARTIES"
  | "DISCOUNTS"
  | "EXPENSES"
  | "BUCKETS";

const DONUT_COLORS = [
  "#92400E",
  "#047857",
  "#0369A1",
  "#B45309",
  "#7C3AED",
  "#B91C1C",
  "#57534E",
];

function csvEscape(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function ProfitReportClient({
  initialStartDate,
  initialEndDate,
  initialReport,
  initialAllocation,
  bucketsSeededFallback = false,
}: {
  initialStartDate: string;
  initialEndDate: string;
  initialReport: VyaparReport;
  initialAllocation: BucketAllocation;
  bucketsSeededFallback?: boolean;
}) {
  const [tab, setTab] = useState<TabKey>("OVERVIEW");
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [report, setReport] = useState<VyaparReport>(initialReport);
  const [allocation, setAllocation] = useState<BucketAllocation>(initialAllocation);
  const [usingFallbackBuckets, setUsingFallbackBuckets] = useState(bucketsSeededFallback);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [productFilter, setProductFilter] = useState<
    "ALL" | "FOOD" | "BEVERAGES" | "RETAIL" | "ADDONS" | "COOKING"
  >("ALL");
  const [expenseStatusFilter, setExpenseStatusFilter] = useState<
    "ALL" | "PAID" | "UDHARI_PENDING"
  >("ALL");
  const [vendorFilter, setVendorFilter] = useState("");
  const [markingExpenseId, setMarkingExpenseId] = useState<string | null>(null);

  // Bucket creation form
  const [showAddBucket, setShowAddBucket] = useState(false);
  const [newBucketName, setNewBucketName] = useState("");
  const [newBucketCat, setNewBucketCat] = useState<ProfitBucketCategory>("EMI");
  const [newBucketMonthly, setNewBucketMonthly] = useState("");
  const [newBucketGoal, setNewBucketGoal] = useState("");
  const [newBucketPriority, setNewBucketPriority] = useState("8");
  const [bucketBusyId, setBucketBusyId] = useState<string | null>(null);

  async function loadRange(nextStart = startDate, nextEnd = endDate) {
    setLoading(true);
    setToast(null);
    try {
      const res = await fetch(
        `/api/dashboard/profit?startDate=${encodeURIComponent(nextStart)}&endDate=${encodeURIComponent(nextEnd)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error ?? "Failed to load report");
        return;
      }
      setReport(data.report);
      setAllocation(data.bucketAllocation);
      setUsingFallbackBuckets(Boolean(data.bucketsSeededFallback));
    } finally {
      setLoading(false);
    }
  }

  function applyQuickRange(kind: "THIS_MONTH" | "LAST_MONTH" | "LAST_30") {
    const now = new Date();
    let s = "";
    let e = now.toISOString().slice(0, 10);
    if (kind === "THIS_MONTH") {
      s = `${e.slice(0, 7)}-01`;
    } else if (kind === "LAST_MONTH") {
      const firstThis = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const lastPrev = new Date(firstThis.getTime() - 86400000);
      const firstPrev = new Date(Date.UTC(lastPrev.getUTCFullYear(), lastPrev.getUTCMonth(), 1));
      s = firstPrev.toISOString().slice(0, 10);
      e = lastPrev.toISOString().slice(0, 10);
    } else {
      const past = new Date(now.getTime() - 29 * 86400000);
      s = past.toISOString().slice(0, 10);
    }
    setStartDate(s);
    setEndDate(e);
    void loadRange(s, e);
  }

  async function handleMarkExpensePaid(expenseId: string) {
    setMarkingExpenseId(expenseId);
    try {
      const res = await fetch("/api/dashboard/expenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expenseId, paymentStatus: "PAID" }),
      });
      if (res.ok) {
        setToast("Vendor Udhari marked as PAID.");
        await loadRange();
      }
    } finally {
      setMarkingExpenseId(null);
    }
  }

  async function handleCreateBucket(e: React.FormEvent) {
    e.preventDefault();
    setBucketBusyId("create");
    setToast(null);
    try {
      const res = await fetch("/api/dashboard/profit/buckets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newBucketName.trim(),
          category: newBucketCat,
          monthlyTargetPaise: Math.max(0, Math.round((Number(newBucketMonthly) || 0) * 100)),
          totalGoalPaise: Math.max(0, Math.round((Number(newBucketGoal) || 0) * 100)),
          priorityOrder: Math.max(1, Number(newBucketPriority) || 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error ?? "Run migration 0018 in Supabase SQL Editor first.");
        return;
      }
      setNewBucketName("");
      setNewBucketMonthly("");
      setNewBucketGoal("");
      setShowAddBucket(false);
      setToast("Profit bucket added.");
      await loadRange();
    } finally {
      setBucketBusyId(null);
    }
  }

  async function handleMarkTransferred(bucketId: string, amountPaise: number) {
    if (amountPaise <= 0) return;
    if (bucketId.startsWith("default-")) {
      setToast("Please run migration 0018 in Supabase SQL Editor to persist transfers.");
      return;
    }
    setBucketBusyId(bucketId);
    setToast(null);
    try {
      const res = await fetch("/api/dashboard/profit/buckets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bucketId,
          amountPaise,
          periodMonth: startDate.slice(0, 7),
          notes: `Allocated from ${formatDateDDMMYYYY(startDate)}–${formatDateDDMMYYYY(endDate)} profit`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error ?? "Failed to record transfer");
        return;
      }
      setToast(`Marked ${formatInr(amountPaise)} transferred!`);
      await loadRange();
    } finally {
      setBucketBusyId(null);
    }
  }

  const filteredProducts = useMemo(
    () =>
      report.productReport.filter(
        (p) => productFilter === "ALL" || p.bucket === productFilter
      ),
    [report.productReport, productFilter]
  );

  const filteredExpenses = useMemo(
    () =>
      report.expenses.filter((e) => {
        if (
          expenseStatusFilter !== "ALL" &&
          (e.payment_status ?? "PAID") !== expenseStatusFilter
        ) {
          return false;
        }
        if (
          vendorFilter.trim() &&
          !(e.vendor_name ?? "").toLowerCase().includes(vendorFilter.trim().toLowerCase()) &&
          !e.description.toLowerCase().includes(vendorFilter.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [report.expenses, expenseStatusFilter, vendorFilter]
  );

  function exportActiveTabCsv() {
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];
    if (tab === "PRODUCTS") {
      headers = ["Item", "Category", "Qty", "Unit", "Net Sales (INR)", "Share %"];
      rows = filteredProducts.map((p) => [
        p.name,
        p.bucket,
        p.qty,
        p.unit,
        (p.netPaise / 100).toFixed(2),
        p.sharePercent,
      ]);
    } else if (tab === "PARTIES") {
      headers = ["Party Name", "Phone", "Stays", "Total Billed", "Collected", "Pending"];
      rows = report.partyReport.map((p) => [
        p.partyName,
        p.phone,
        p.stays,
        (p.totalBilledPaise / 100).toFixed(2),
        (p.collectedPaise / 100).toFixed(2),
        (p.pendingPaise / 100).toFixed(2),
      ]);
    } else if (tab === "DISCOUNTS") {
      headers = ["Room", "Nights", "Gross Tariff", "Discounts", "Net Realized", "Avg Net/Night"];
      rows = report.discountAudit.map((r) => [
        `Room ${r.roomNumber} ${r.roomName}`,
        r.nights,
        (r.grossPaise / 100).toFixed(2),
        (r.discountPaise / 100).toFixed(2),
        (r.netPaise / 100).toFixed(2),
        (r.avgNetRatePerNightPaise / 100).toFixed(2),
      ]);
    } else if (tab === "EXPENSES") {
      headers = ["Date", "Category", "Vendor", "Description", "Status", "Amount"];
      rows = filteredExpenses.map((e) => [
        formatDateDDMMYYYY(e.expense_date),
        e.category,
        e.vendor_name ?? "",
        e.description,
        e.payment_status ?? "PAID",
        (e.amount_paise / 100).toFixed(2),
      ]);
    } else if (tab === "BUCKETS") {
      headers = ["Priority", "Bucket", "Category", "Monthly Target", "Goal", "Recommended Transfer"];
      rows = allocation.allocations.map((b) => [
        b.priority_order,
        b.name,
        b.category,
        (b.monthly_target_paise / 100).toFixed(2),
        (b.total_goal_paise / 100).toFixed(2),
        (b.recommendedTransferPaise / 100).toFixed(2),
      ]);
    } else {
      headers = ["Metric", "Amount (INR)"];
      rows = [
        ["Net Room Revenue", (k.netRoomRevenuePaise / 100).toFixed(2)],
        ["Net Food Revenue (All)", (k.netFoodRevenuePaise / 100).toFixed(2)],
        ["Total Net Billed (Accrual)", (k.totalNetBilledPaise / 100).toFixed(2)],
        ["Actual Cash Collected", (k.collectedCashPaise / 100).toFixed(2)],
        ["Advance Liability (Unearned)", (k.advanceLiabilityPaise / 100).toFixed(2)],
        ["Pending Receivables", (k.pendingReceivablesPaise / 100).toFixed(2)],
        ["Total Expenses (Paid + Udhari)", (k.totalExpensesPaise / 100).toFixed(2)],
        ["Vendor Udhari Due", (k.totalUdhariPendingPaise / 100).toFixed(2)],
        ["True Cash Profit", (k.trueCashProfitPaise / 100).toFixed(2)],
      ];
    }

    const csv = [headers, ...rows]
      .map((line) => line.map(csvEscape).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `saguntara-${tab.toLowerCase()}-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const k = report.kpis;
  const maxBar = Math.max(
    1,
    ...report.stackedSeries.map(
      (d) => d.roomPaise + d.foodPaise + d.expensesPaise
    )
  );

  // Donut segments
  const donutRadius = 54;
  const donutCirc = 2 * Math.PI * donutRadius;
  let cumulativeOffset = 0;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-headline text-2xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
            Profit &amp; Analytics Suite
          </h1>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            Vyapar-style Accrual vs. Cash accounting, Vendor Udhari tracking, and Smart Profit Buckets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1">
            {(
              [
                ["THIS_MONTH", "This Month"],
                ["LAST_MONTH", "Last Month"],
                ["LAST_30", "30 Days"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyQuickRange(key)}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#A8A29E]"
              >
                {label}
              </button>
            ))}
          </div>
          <DateInputDDMMYYYY
            value={startDate}
            onChange={setStartDate}
            className="w-32 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
          />
          <DateInputDDMMYYYY
            value={endDate}
            onChange={setEndDate}
            className="w-32 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadRange()}
            className="rounded-lg bg-[#92400E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#78350F] disabled:opacity-50 dark:bg-[#F59E0B] dark:text-[#291300]"
          >
            {loading ? "..." : "Apply"}
          </button>
          <button
            type="button"
            onClick={exportActiveTabCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
          >
            <Printer className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 dark:border-[#92400E] dark:bg-[#292524] dark:text-[#F59E0B]">
          {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E7E5E4] bg-white p-1.5 print:hidden dark:border-[#292524] dark:bg-[#1C1917]">
        {(
          [
            ["OVERVIEW", "Overview Dashboard"],
            ["PRODUCTS", "Product / Item-Wise"],
            ["PARTIES", "Customer (Party)-Wise"],
            ["DISCOUNTS", "Category & Discount Audit"],
            ["EXPENSES", "Expenses & Vendor Udhari"],
            ["BUCKETS", "Profit Allocation / Goals"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === key
                ? "bg-[#92400E] text-white shadow-xs dark:bg-[#F59E0B] dark:text-[#291300]"
                : "text-[#57534E] hover:bg-stone-100 dark:text-[#A8A29E] dark:hover:bg-[#292524]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW DASHBOARD */}
      {tab === "OVERVIEW" && (
        <div className="space-y-5">
          {/* Primary KPI Grid */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
              <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8A29E]">
                Net Room Revenue
              </span>
              <span className="mt-1 block font-mono text-xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                {formatInr(k.netRoomRevenuePaise)}
              </span>
            </article>
            <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
              <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8A29E]">
                Net Food, Bev &amp; Cooking
              </span>
              <span className="mt-1 block font-mono text-xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                {formatInr(k.netFoodRevenuePaise)}
              </span>
            </article>
            <article className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
              <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                Actual Cash Collected (Earned)
              </span>
              <span className="mt-1 block font-mono text-xl font-bold text-emerald-800 dark:text-emerald-300">
                {formatInr(k.collectedCashPaise)}
              </span>
            </article>
            <article className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-[#92400E] dark:bg-[#292524]">
              <span className="text-[11px] font-semibold text-amber-900 dark:text-[#F59E0B]">
                True Cash Profit
              </span>
              <span
                className={`mt-1 block font-mono text-xl font-bold ${
                  k.trueCashProfitPaise >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {formatInr(k.trueCashProfitPaise)}
              </span>
            </article>
          </section>

          {/* Secondary KPIs (Accrual vs Cash Reconciliation) */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
              <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8A29E]">
                Total Expenses (incl. Udhari)
              </span>
              <span className="mt-1 block font-mono text-lg font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
                {formatInr(k.totalExpensesPaise)}
              </span>
              <span className="text-[10px] text-stone-500">
                Udhari Due: {formatInr(k.totalUdhariPendingPaise)}
              </span>
            </article>
            <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
              <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8A29E]">
                Pending Receivables
              </span>
              <span className="mt-1 block font-mono text-lg font-bold text-[#92400E] dark:text-[#F59E0B]">
                {formatInr(k.pendingReceivablesPaise)}
              </span>
            </article>
            <article className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-900 dark:bg-sky-950/30">
              <span className="text-[11px] font-semibold text-sky-900 dark:text-sky-300">
                Advance Liability (Future Stays)
              </span>
              <span className="mt-1 block font-mono text-lg font-bold text-sky-900 dark:text-sky-300">
                {formatInr(k.advanceLiabilityPaise)}
              </span>
              <span className="text-[10px] text-sky-700/80 dark:text-sky-400">
                Excluded from Net Profit
              </span>
            </article>
            <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
              <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8A29E]">
                Total Net Billed (Accrual)
              </span>
              <span className="mt-1 block font-mono text-lg font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                {formatInr(k.totalNetBilledPaise)}
              </span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
                Reconciled delta: {formatInr(k.reconciliationDeltaPaise)}
              </span>
            </article>
          </section>

          {/* Interactive Charts Row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Stacked Bar Chart */}
            <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 lg:col-span-8 dark:border-[#292524] dark:bg-[#1C1917]">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                  Room vs. Food vs. Expenses (Daily)
                </h2>
                <div className="flex gap-3 text-[11px] font-semibold text-[#57534E] dark:text-[#A8A29E]">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#0369A1]" /> Room
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#047857]" /> Food
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#B91C1C]" /> Expenses
                  </span>
                </div>
              </div>

              {report.stackedSeries.length === 0 ? (
                <p className="py-12 text-center text-xs text-stone-500">
                  No transactions in this date range.
                </p>
              ) : (
                <div className="flex h-52 items-end gap-2 overflow-x-auto pb-2">
                  {report.stackedSeries.map((d) => {
                    const roomH = Math.round((d.roomPaise / maxBar) * 160);
                    const foodH = Math.round((d.foodPaise / maxBar) * 160);
                    const expH = Math.round((d.expensesPaise / maxBar) * 160);
                    return (
                      <div
                        key={d.date}
                        title={`${formatDateDDMMYYYY(d.date)} · Room ${formatInr(d.roomPaise)} | Food ${formatInr(d.foodPaise)} | Exp ${formatInr(d.expensesPaise)}`}
                        className="flex min-w-[26px] flex-1 flex-col items-center gap-1"
                      >
                        <div className="flex w-full max-w-[34px] flex-col-reverse overflow-hidden rounded-t-md bg-stone-100 dark:bg-[#292524]">
                          {roomH > 0 && (
                            <div style={{ height: roomH }} className="bg-[#0369A1]" />
                          )}
                          {foodH > 0 && (
                            <div style={{ height: foodH }} className="bg-[#047857]" />
                          )}
                          {expH > 0 && (
                            <div style={{ height: expH }} className="bg-[#B91C1C]" />
                          )}
                        </div>
                        <span className="font-mono text-[9px] text-stone-500">
                          {d.date.slice(8)}/{d.date.slice(5, 7)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Expense Donut Chart */}
            <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 lg:col-span-4 dark:border-[#292524] dark:bg-[#1C1917]">
              <h2 className="mb-3 text-sm font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                Expense Breakdown
              </h2>
              {report.expenseBreakdown.length === 0 ? (
                <p className="py-12 text-center text-xs text-stone-500">
                  No expenses logged in this range.
                </p>
              ) : (
                <div className="flex flex-col items-center gap-4">
                  <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
                    {report.expenseBreakdown.map((seg, idx) => {
                      const frac =
                        k.totalExpensesPaise > 0
                          ? seg.amountPaise / k.totalExpensesPaise
                          : 0;
                      const dash = frac * donutCirc;
                      const offset = -cumulativeOffset;
                      cumulativeOffset += dash;
                      return (
                        <circle
                          key={seg.category}
                          cx="70"
                          cy="70"
                          r={donutRadius}
                          fill="transparent"
                          stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          strokeWidth="20"
                          strokeDasharray={`${dash} ${donutCirc}`}
                          strokeDashoffset={offset}
                        />
                      );
                    })}
                  </svg>
                  <div className="w-full space-y-1.5 text-xs">
                    {report.expenseBreakdown.map((seg, idx) => (
                      <div key={seg.category} className="flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                            }}
                          />
                          {seg.category}
                        </span>
                        <span className="font-mono font-semibold">
                          {formatInr(seg.amountPaise)} ({seg.percent}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCT / ITEM-WISE REPORT */}
      {tab === "PRODUCTS" && (
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <div className="mb-3 flex flex-wrap gap-2">
            {(["ALL", "FOOD", "BEVERAGES", "RETAIL", "ADDONS", "COOKING"] as const).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setProductFilter(f)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    productFilter === f
                      ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                      : "bg-stone-100 text-stone-700 dark:bg-[#292524] dark:text-[#A8A29E]"
                  }`}
                >
                  {f}
                </button>
              )
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-[#292524]">
                <tr>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3">Unit</th>
                  <th className="py-2 pr-3 text-right">Net Sales</th>
                  <th className="py-2 text-right">% Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-[#292524]">
                {filteredProducts.map((p) => (
                  <tr key={`${p.name}-${p.bucket}`}>
                    <td className="py-2.5 pr-3 font-medium">{p.name}</td>
                    <td className="py-2.5 pr-3 text-xs">{p.bucket}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs">{p.qty}</td>
                    <td className="py-2.5 pr-3 text-xs">{p.unit}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold">
                      {formatInr(p.netPaise)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs text-stone-500">
                      {p.sharePercent}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: CUSTOMER (PARTY)-WISE REPORT */}
      {tab === "PARTIES" && (
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-[#292524]">
                <tr>
                  <th className="py-2 pr-3">Party Name</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3 text-right">Stays</th>
                  <th className="py-2 pr-3 text-right">Total Billed</th>
                  <th className="py-2 pr-3 text-right">Collected</th>
                  <th className="py-2 text-right">Pending Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-[#292524]">
                {report.partyReport.map((p) => (
                  <tr key={`${p.phone}-${p.partyName}`}>
                    <td className="py-2.5 pr-3 font-semibold">
                      {p.customerId ? (
                        <Link
                          href={`/dashboard/customers/${p.customerId}`}
                          className="text-amber-800 hover:underline dark:text-[#F59E0B]"
                        >
                          {p.partyName}
                        </Link>
                      ) : (
                        p.partyName
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs">{p.phone}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs">{p.stays}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs">
                      {formatInr(p.totalBilledPaise)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs text-emerald-700 dark:text-emerald-400">
                      {formatInr(p.collectedPaise)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
                      {formatInr(p.pendingPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: CATEGORY & DISCOUNT AUDIT */}
      {tab === "DISCOUNTS" && (
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <div className="mb-4 flex flex-wrap gap-4 text-xs">
            <span>
              Gross Room Tariff:{" "}
              <strong className="font-mono">{formatInr(k.grossRoomTariffPaise)}</strong>
            </span>
            <span>
              Total Room Discounts:{" "}
              <strong className="font-mono text-red-700">
                -{formatInr(k.roomDiscountPaise)}
              </strong>
            </span>
            <span>
              Net Room Revenue:{" "}
              <strong className="font-mono text-emerald-700">
                {formatInr(k.netRoomRevenuePaise)}
              </strong>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-[#292524]">
                <tr>
                  <th className="py-2 pr-3">Room</th>
                  <th className="py-2 pr-3 text-right">Nights</th>
                  <th className="py-2 pr-3 text-right">Gross Tariff</th>
                  <th className="py-2 pr-3 text-right">Discount Given</th>
                  <th className="py-2 pr-3 text-right">Net Realized</th>
                  <th className="py-2 text-right">Avg Net Rate / Night</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-[#292524]">
                {report.discountAudit.map((r) => (
                  <tr key={r.roomId}>
                    <td className="py-2.5 pr-3 font-semibold">
                      Room {r.roomNumber} ({r.roomName})
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs">{r.nights}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs">
                      {formatInr(r.grossPaise)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs text-red-700">
                      -{formatInr(r.discountPaise)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-emerald-700">
                      {formatInr(r.netPaise)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs">
                      {formatInr(r.avgNetRatePerNightPaise)}/nt
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 5: EXPENSES & VENDOR UDHARI */}
      {tab === "EXPENSES" && (
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 dark:border-[#292524] dark:bg-[#1C1917]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              {(["ALL", "PAID", "UDHARI_PENDING"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setExpenseStatusFilter(s)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    expenseStatusFilter === s
                      ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                      : "bg-stone-100 text-stone-700 dark:bg-[#292524] dark:text-[#A8A29E]"
                  }`}
                >
                  {s === "UDHARI_PENDING" ? "Pending Udhari" : s}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Filter vendor or description..."
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210]"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-[#292524]">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Vendor</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-[#292524]">
                {filteredExpenses.map((e) => {
                  const isPending = e.payment_status === "UDHARI_PENDING";
                  return (
                    <tr key={e.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs">
                        {formatDateDDMMYYYY(e.expense_date)}
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-semibold">{e.category}</td>
                      <td className="py-2.5 pr-3 text-xs">{e.vendor_name || "—"}</td>
                      <td className="py-2.5 pr-3 text-xs">{e.description}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isPending
                              ? "bg-red-100 text-red-700"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isPending ? "UDHARI PENDING" : "PAID"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">
                        {formatInr(e.amount_paise)}
                      </td>
                      <td className="py-2.5 text-right">
                        {isPending && (
                          <button
                            type="button"
                            disabled={markingExpenseId === e.id}
                            onClick={() => void handleMarkExpensePaid(e.id)}
                            className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                          >
                            {markingExpenseId === e.id ? "..." : "Mark Paid"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 6: SMART PROFIT BUCKETS & MONTHLY TARGETS */}
      {tab === "BUCKETS" && (
        <div className="space-y-4">
          {usingFallbackBuckets && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-[#92400E] dark:bg-[#292524] dark:text-[#F59E0B]">
              Showing default pre-seeded buckets. Run <code>supabase/migrations/0018_vyapar_reports_udhari_buckets.sql</code> in the Supabase SQL Editor to persist custom buckets &amp; transfer logs.
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <article className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                True Net Cash Available
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold text-emerald-800 dark:text-emerald-300">
                {formatInr(allocation.availableCashPaise)}
              </span>
            </article>
            <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
              <span className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
                Remaining Spendable Cash
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold text-[#92400E] dark:text-[#F59E0B]">
                {formatInr(allocation.remainingSpendableCashPaise)}
              </span>
            </article>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowAddBucket((prev) => !prev)}
                className="rounded-xl bg-[#92400E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#78350F] dark:bg-[#F59E0B] dark:text-[#291300]"
              >
                {showAddBucket ? "Close Form" : "+ Add Custom Bucket"}
              </button>
            </div>
          </div>

          {showAddBucket && (
            <form
              onSubmit={handleCreateBucket}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E7E5E4] bg-white p-4 sm:grid-cols-6 dark:border-[#292524] dark:bg-[#1C1917]"
            >
              <input
                type="text"
                required
                placeholder="Bucket Name"
                value={newBucketName}
                onChange={(e) => setNewBucketName(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-xs sm:col-span-2 dark:border-[#292524] dark:bg-[#141210]"
              />
              <select
                value={newBucketCat}
                onChange={(e) => setNewBucketCat(e.target.value as ProfitBucketCategory)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
              >
                <option value="EMI">EMI</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="VENDOR_RESERVE">Vendor Reserve</option>
                <option value="OFF_SEASON">Off-Season</option>
                <option value="INVESTMENT">Investment</option>
                <option value="OWNER_DRAW">Owner Draw</option>
              </select>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Monthly ₹"
                value={newBucketMonthly}
                onChange={(e) => setNewBucketMonthly(e.target.value.replace(/[^0-9]/g, ""))}
                className="rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="Goal ₹ (opt)"
                value={newBucketGoal}
                onChange={(e) => setNewBucketGoal(e.target.value.replace(/[^0-9]/g, ""))}
                className="rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="Priority (1-100)"
                value={newBucketPriority}
                onChange={(e) => setNewBucketPriority(e.target.value.replace(/[^0-9]/g, ""))}
                className="rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
              <button
                type="submit"
                disabled={bucketBusyId === "create"}
                className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 sm:col-span-6"
              >
                Save Bucket
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {allocation.allocations.map((b) => {
              const target = b.total_goal_paise > 0 ? b.total_goal_paise : b.monthly_target_paise;
              const current = b.total_goal_paise > 0 ? b.transferred_total_paise : b.transferredThisMonthPaise;
              const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
              return (
                <article
                  key={b.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-600 dark:bg-[#292524] dark:text-[#A8A29E]">
                        P{b.priority_order} · {b.category}
                      </span>
                      <h3 className="mt-1 text-sm font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                        {b.name}
                      </h3>
                      <p className="text-[11px] text-stone-500">
                        {b.total_goal_paise > 0
                          ? `Goal: ${formatInr(b.total_goal_paise)} (Saved: ${formatInr(b.transferred_total_paise)})`
                          : `Monthly Target: ${formatInr(b.monthly_target_paise)} (Transferred: ${formatInr(b.transferredThisMonthPaise)})`}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-semibold text-stone-500">
                        Recommended
                      </span>
                      <span className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                        {formatInr(b.recommendedTransferPaise)}
                      </span>
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-[#292524]">
                    <div
                      className="h-full rounded-full bg-[#92400E] transition-all dark:bg-[#F59E0B]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-stone-500">{pct}% funded</span>
                    <div className="flex items-center gap-2">
                      {!b.id.startsWith("default-") && (
                        <button
                          type="button"
                          disabled={bucketBusyId === b.id}
                          onClick={async () => {
                            setBucketBusyId(b.id);
                            try {
                              const res = await fetch(
                                `/api/dashboard/profit/buckets?id=${encodeURIComponent(b.id)}`,
                                { method: "DELETE" }
                              );
                              if (res.ok) {
                                setToast(`Archived bucket "${b.name}".`);
                                await loadRange();
                              }
                            } finally {
                              setBucketBusyId(null);
                            }
                          }}
                          className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-100 dark:border-[#292524] dark:text-[#A8A29E]"
                        >
                          Archive
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={bucketBusyId === b.id || b.recommendedTransferPaise <= 0}
                        onClick={() =>
                          void handleMarkTransferred(b.id, b.recommendedTransferPaise)
                        }
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-40"
                      >
                        {bucketBusyId === b.id ? "Saving..." : "Mark Transferred"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
