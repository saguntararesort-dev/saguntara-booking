"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatInr } from "@/services/pricing";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";
import type { ExpenseCategory } from "@/types/database";

interface ExpenseRow {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount_paise: number;
  expense_date: string;
}

export default function ExpensesClient({
  homestayId,
  initialExpenses,
}: {
  homestayId: string;
  initialExpenses: ExpenseRow[];
}) {
  const router = useRouter();
  const [category, setCategory] = useState<ExpenseCategory>("SEAFOOD");
  const [description, setDescription] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
          description,
          amountPaise,
          expenseDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error ?? "Failed to save expense");
      } else {
        setStatus("Expense recorded.");
        setDescription("");
        setAmountRupees("");
        router.refresh();
      }
    } catch {
      setStatus("Network error while saving expense.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Owner Expenses Ledger
        </h1>
        <p className="text-sm text-stone-600">
          Restricted to owner role. Track seafood, grocery, electricity,
          maintenance, and staff expenses.
        </p>
      </div>

      <form
        onSubmit={handleAddExpense}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
      >
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
        >
          <option value="SEAFOOD">Seafood</option>
          <option value="GROCERY">Grocery</option>
          <option value="ELECTRICITY">Electricity</option>
          <option value="MAINTENANCE">Maintenance</option>
          <option value="STAFF">Staff</option>
          <option value="LAUNDRY">Laundry</option>
          <option value="OTHER">Other</option>
        </select>
        <input
          type="text"
          required
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min="1"
          step="1"
          required
          placeholder="Amount (INR)"
          value={amountRupees}
          onChange={(e) => setAmountRupees(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
        />
        <DateInputDDMMYYYY
          required
          ariaLabel="Expense date"
          value={expenseDate}
          onChange={(val) => setExpenseDate(val)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={loading || !homestayId}
          className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
        >
          {loading ? "Saving..." : "Add Expense"}
        </button>
      </form>

      {status && (
        <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-800">
          {status}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
            <tr>
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Category</th>
              <th className="py-2 pr-4">Description</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {initialExpenses.map((exp) => (
              <tr key={exp.id}>
                <td className="py-2 pr-4 text-xs">{exp.expense_date}</td>
                <td className="py-2 pr-4 text-xs font-semibold">
                  {exp.category}
                </td>
                <td className="py-2 pr-4">{exp.description}</td>
                <td className="py-2 text-right font-semibold">
                  {formatInr(exp.amount_paise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
