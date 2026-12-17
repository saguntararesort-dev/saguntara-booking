"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatInr } from "@/services/pricing";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";

export interface StockWasteItem {
  id: string;
  homestay_id: string;
  name_en: string;
  item_type: "IN_HOUSE" | "RETAIL" | "OUTSOURCED";
  unit: string;
  current_stock: number;
  low_stock_limit: number;
}

export default function StockWasteClient({
  homestayId,
  items,
  isOwner,
}: {
  homestayId: string;
  items: StockWasteItem[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const [restockId, setRestockId] = useState(
    items.find((i) => i.item_type === "RETAIL")?.id ?? items[0]?.id ?? ""
  );
  const [addQty, setAddQty] = useState("10");
  const [restockMsg, setRestockMsg] = useState<string | null>(null);

  const [wasteItemId, setWasteItemId] = useState(items[0]?.id ?? "");
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [wastedQty, setWastedQty] = useState("0");
  const [homeUseQty, setHomeUseQty] = useState("0");
  const [wasteMsg, setWasteMsg] = useState<string | null>(null);

  async function handleRestock(e: React.FormEvent) {
    e.preventDefault();
    setRestockMsg(null);
    const res = await fetch("/api/dashboard/stock-waste", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menuItemId: restockId,
        addQty: Number(addQty || 0),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setRestockMsg(
        `Restocked ${data.item.name_en}: New stock = ${data.item.current_stock}`
      );
      router.refresh();
    } else {
      setRestockMsg(data.error ?? "Failed to restock");
    }
  }

  async function handleWasteLog(e: React.FormEvent) {
    e.preventDefault();
    setWasteMsg(null);
    const res = await fetch("/api/dashboard/waste-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        homestayId,
        menuItemId: wasteItemId,
        logDate,
        orderedQty: 0,
        billedQty: 0,
        wastedQty: Number(wastedQty || 0),
        homeUseQty: Number(homeUseQty || 0),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setWasteMsg(
        isOwner
          ? `Waste logged! Margin loss: ${formatInr(data.log.loss_amount_paise)}`
          : "Daily waste & home-use logged!"
      );
      router.refresh();
    } else {
      setWasteMsg(data.error ?? "Failed to log waste");
    }
  }

  return (
    <div className="space-y-6">
      {/* Incoming Retail Stock Restock */}
      <form
        onSubmit={handleRestock}
        className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold text-stone-900">
          Incoming Retail Stock (+ Add Stock)
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            value={restockId}
            onChange={(e) => setRestockId(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name_en} (Current: {i.current_stock} {i.unit.toLowerCase()})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            required
            placeholder="Add Qty"
            value={addQty}
            onChange={(e) => setAddQty(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!restockId}
            className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50"
          >
            + Add Stock
          </button>
        </div>
        {restockMsg && (
          <p className="text-xs font-semibold text-emerald-800">{restockMsg}</p>
        )}
      </form>

      {/* Daily Outsourced Waste & Home-Use Logger */}
      <form
        onSubmit={handleWasteLog}
        className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold text-stone-900">
          Daily Outsourced Waste &amp; Home/Staff Use Logger
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <select
            value={wasteItemId}
            onChange={(e) => setWasteItemId(e.target.value)}
            className="col-span-2 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name_en} ({i.item_type})
              </option>
            ))}
          </select>
          <DateInputDDMMYYYY
            ariaLabel="Log date"
            value={logDate}
            onChange={(val) => setLogDate(val)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            placeholder="Wasted Qty"
            value={wastedQty}
            onChange={(e) => setWastedQty(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            placeholder="Home Use Qty"
            value={homeUseQty}
            onChange={(e) => setHomeUseQty(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={!homestayId || !wasteItemId}
          className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          Save Daily Waste Log
        </button>
        {wasteMsg && (
          <p className="text-xs font-semibold text-amber-800">{wasteMsg}</p>
        )}
      </form>
    </div>
  );
}
