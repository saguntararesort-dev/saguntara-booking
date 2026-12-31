"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";
import type { ExpenseCategory } from "@/types/database";

interface ExpenseRow {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount_paise: number;
  expense_date: string;
  vendor_name?: string | null;
  payment_status?: "PAID" | "UDHARI_PENDING";
  paid_at?: string | null;
}

export default function ExpensesClient({
  homestayId,
  initialExpenses,
}: {
  homestayId: string;
  initialExpenses: ExpenseRow[];
}) {
  const router = useRouter();
  const [expenses, setExpenses] = useState<ExpenseRow[]>(initialExpenses);
  const [category, setCategory] = useState<ExpenseCategory>("SEAFOOD");
  const [vendorName, setVendorName] = useState("");
  const [description, setDescription] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"PAID" | "UDHARI_PENDING">(
    "PAID"
  );
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [filterStatus, setFilterStatus] = useState<"ALL" | "PAID" | "UDHARI_PENDING">("ALL");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const totalPaidPaise = expenses
    .filter((e) => (e.payment_status ?? "PAID") === "PAID")
    .reduce((s, e) => s + e.amount_paise, 0);
  const totalUdhariPaise = expenses
    .filter((e) => e.payment_status === "UDHARI_PENDING")
    .reduce((s, e) => s + e.amount_paise, 0);

  const filteredExpenses = expenses.filter((e) => {
    if (filterStatus === "ALL") return true;
    return (e.payment_status ?? "PAID") === filterStatus;
  });

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    const amountPaise = Math.round(Number(amountRupees) * 100);
    try {
      const res = await fetch("/api/dashboard/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homestayId,
          category,
          vendorName: vendorName.trim(),
          description,
          amountPaise,
          expenseDate,
          paymentStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error ?? "Failed to save expense");
      } else {
        setExpenses((prev) => [
          {
            ...data.expense,
            vendor_name: data.expense.vendor_name ?? (vendorName.trim() || null),
            payment_status: data.expense.payment_status ?? paymentStatus,
          },
          ...prev,
        ]);
        setStatus(
          paymentStatus === "UDHARI_PENDING"
            ? "Vendor Udhari credit purchase recorded (included in True Expenses)."
            : "Paid expense recorded."
        );
        setDescription("");
        setVendorName("");
        setAmountRupees("");
        router.refresh();
      }
    } catch {
      setStatus("Network error while saving expense.");
    } finally {
      setLoading(false);
    }
  }

  async function handleMarkPaid(expenseId: string) {
    setMarkingId(expenseId);
    try {
      const res = await fetch("/api/dashboard/expenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expenseId, paymentStatus: "PAID" }),
      });
      if (res.ok) {
        setExpenses((prev) =>
          prev.map((e) =>
            e.id === expenseId
              ? { ...e, payment_status: "PAID", paid_at: new Date().toISOString() }
              : e
          )
        );
        router.refresh();
      }
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
          Expenses &amp; Vendor Udhari (Accounts Payable)
        </h1>
        <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
          Log paid expenses and credit purchases (Kirana, Fish, Outsourced Chapati/Ghavane). Both Paid and Pending Udhari count in True Net Profit immediately.
        </p>
      </div>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Total Expenses (Paid + Udhari)
          </span>
          <span className="mt-1 block font-mono text-2xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
            {formatInr(totalPaidPaise + totalUdhariPaise)}
          </span>
        </article>
        <article className="rounded-2xl border border-[#E7E5E4] bg-white p-4 dark:border-[#292524] dark:bg-[#1C1917]">
          <span className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
            Paid Expenses
          </span>
          <span className="mt-1 block font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatInr(totalPaidPaise)}
          </span>
        </article>
        <article className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-[#92400E] dark:bg-[#292524]">
          <span className="block text-xs font-semibold text-amber-900 dark:text-[#F59E0B]">
            Total Vendor Udhari Due
          </span>
          <span className="mt-1 block font-mono text-2xl font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
            {formatInr(totalUdhariPaise)}
          </span>
        </article>
      </section>

      <form
        onSubmit={handleAddExpense}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-7 dark:border-[#292524] dark:bg-[#1C1917]"
      >
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
        >
          <option value="SEAFOOD">Seafood / Fish</option>
          <option value="GROCERY">Grocery / Kirana</option>
          <option value="ELECTRICITY">Electricity</option>
          <option value="MAINTENANCE">Maintenance</option>
          <option value="STAFF">Staff</option>
          <option value="LAUNDRY">Laundry</option>
          <option value="OTHER">Outsourced / Other</option>
        </select>
        <input
          type="text"
          placeholder="Vendor Name (optional)"
          value={vendorName}
          onChange={(e) => setVendorName(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
        />
        <input
          type="text"
          required
          placeholder="Description (e.g. Surmai / Ghavane)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
        />
        <input
          type="text"
          inputMode="numeric"
          required
          placeholder="Amount (₹)"
          value={amountRupees}
          onWheel={(e) => e.currentTarget.blur()}
          onChange={(e) => setAmountRupees(e.target.value.replace(/[^0-9]/g, ""))}
          className="rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
        />
        <select
          value={paymentStatus}
          onChange={(e) =>
            setPaymentStatus(e.target.value as "PAID" | "UDHARI_PENDING")
          }
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
        >
          <option value="PAID">Paid</option>
          <option value="UDHARI_PENDING">Udhari (Pending)</option>
        </select>
        <DateInputDDMMYYYY
          required
          ariaLabel="Expense date"
          value={expenseDate}
          onChange={(val) => setExpenseDate(val)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
        />
        <button
          type="submit"
          disabled={loading || !homestayId}
          className="rounded-lg bg-[#92400E] px-4 py-2 text-xs font-bold text-white hover:bg-[#78350F] disabled:opacity-60 dark:bg-[#F59E0B] dark:text-[#291300]"
        >
          {loading ? "Saving..." : "Add Expense"}
        </button>
      </form>

      {status && (
        <p className="rounded-lg bg-stone-100 p-3 text-xs font-semibold text-stone-800 dark:bg-[#292524] dark:text-[#F5F5F4]">
          {status}
        </p>
      )}

      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm dark:border-[#292524] dark:bg-[#1C1917]">
        <div className="mb-3 flex flex-wrap gap-2">
          {(
            [
              ["ALL", "All"],
              ["PAID", "Paid"],
              ["UDHARI_PENDING", "Pending Udhari"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterStatus(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                filterStatus === key
                  ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-[#292524] dark:text-[#A8A29E]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-[#292524] dark:text-[#A8A29E]">
              <tr>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Vendor</th>
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4 text-right">Amount</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-[#292524]">
              {filteredExpenses.map((exp) => {
                const isPending = exp.payment_status === "UDHARI_PENDING";
                return (
                  <tr key={exp.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs">
                      {formatDateDDMMYYYY(exp.expense_date)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-semibold">
                      {exp.category}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-stone-600 dark:text-[#A8A29E]">
                      {exp.vendor_name || "—"}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">{exp.description}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isPending
                            ? "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {isPending ? "UDHARI PENDING" : "PAID"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold">
                      {formatInr(exp.amount_paise)}
                    </td>
                    <td className="py-2.5 text-right">
                      {isPending && (
                        <button
                          type="button"
                          disabled={markingId === exp.id}
                          onClick={() => void handleMarkPaid(exp.id)}
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {markingId === exp.id ? "..." : "Mark Paid"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
