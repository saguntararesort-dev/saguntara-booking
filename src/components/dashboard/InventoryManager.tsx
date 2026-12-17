"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatInr } from "@/services/pricing";
import { parseBulkMenuInput, type ParsedBulkProduct } from "@/services/bulk-import";
import type { FoodCategory } from "@/types/database";
import DeleteLockModal from "./DeleteLockModal";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";

export interface InventoryMenuItem {
  id: string;
  name_en: string;
  name_hi: string;
  name_mr: string;
  category: FoodCategory;
  price_paise: number;
  item_type: "IN_HOUSE" | "RETAIL" | "OUTSOURCED";
  unit: string;
  purchase_price_paise: number;
  current_stock: number;
  low_stock_limit: number;
  supplier_name: string | null;
  barcode?: string | null;
  search_keywords?: string | null;
  sub_category?: string | null;
  prep_time_mins?: number;
  show_on_booking_site: boolean;
  is_available: boolean;
}

export default function InventoryManager({
  homestayId,
  items,
  initialWholesalers = [],
}: {
  homestayId: string;
  items: InventoryMenuItem[];
  initialWholesalers?: { id: string; name: string; phone: string | null }[];
}) {
  const router = useRouter();
  const [itemType, setItemType] = useState<
    "IN_HOUSE" | "RETAIL" | "OUTSOURCED"
  >("IN_HOUSE");
  const [nameEn, setNameEn] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [nameMr, setNameMr] = useState("");
  const [searchKeywords, setSearchKeywords] = useState("");
  const [barcode, setBarcode] = useState("");
  const [category, setCategory] = useState<FoodCategory>("FISH");
  const [subCategory, setSubCategory] = useState("Thali");
  const [cuisineType, setCuisineType] = useState("MALVANI_AUTHENTIC");
  const [mealSlot, setMealSlot] = useState("LUNCH");
  const [unit, setUnit] = useState("PLATE");
  const [sellRupees, setSellRupees] = useState("450");
  const [purchaseRupees, setPurchaseRupees] = useState("0");
  const [currentStock, setCurrentStock] = useState("20");
  const [lowStockLimit, setLowStockLimit] = useState("5");
  const [supplierName, setSupplierName] = useState("");
  const [prepTimeMins, setPrepTimeMins] = useState("20");
  const [wholesalers, setWholesalers] = useState(initialWholesalers);
  const [showNewWholesaler, setShowNewWholesaler] = useState(false);
  const [newWholesalerName, setNewWholesalerName] = useState("");
  const [newWholesalerPhone, setNewWholesalerPhone] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [showOnSite, setShowOnSite] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Waste & Home-Use Logger state
  const [wasteItemId, setWasteItemId] = useState(items[0]?.id ?? "");
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [wastedQty, setWastedQty] = useState("0");
  const [homeUseQty, setHomeUseQty] = useState("0");
  const [wasteMsg, setWasteMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPriceRupees, setEditPriceRupees] = useState("");
  const [editStock, setEditStock] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<InventoryMenuItem | null>(
    null
  );
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState(
    "name,category,price,unit,search_keywords\nSurmai Thali,FISH,450,PLATE,surmai kingfish thali\nBisleri Water 1L,RETAIL,20,BOTTLE,water bisleri bottle"
  );
  const [bulkPreview, setBulkPreview] = useState<ParsedBulkProduct[]>([]);
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);

  function previewBulkImport() {
    const { items: parsedItems, errors } = parseBulkMenuInput(bulkText);
    setBulkPreview(parsedItems);
    setBulkErrors(errors);
    setBulkMsg(null);
  }

  async function commitBulkImport() {
    if (!homestayId || bulkPreview.length === 0) return;
    const res = await fetch("/api/dashboard/settings/menu/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homestayId, items: bulkPreview }),
    });
    const data = await res.json();
    if (res.ok) {
      setBulkMsg(`Imported ${data.imported} products successfully!`);
      setBulkPreview([]);
      router.refresh();
    } else {
      setBulkMsg(data.error ?? "Bulk import failed");
    }
  }

  async function saveEditItem(id: string) {
    const res = await fetch("/api/dashboard/settings/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menuItemId: id,
        nameEn: editName.trim(),
        pricePaise: Math.round(Number(editPriceRupees || 0) * 100),
        currentStock: Math.max(0, Number(editStock || 0)),
      }),
    });
    if (res.ok) {
      setEditingId(null);
      router.refresh();
    }
  }

  async function handleCreateWholesaler() {
    if (!newWholesalerName.trim() || !homestayId) return;
    const res = await fetch("/api/dashboard/settings/wholesalers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        homestayId,
        name: newWholesalerName.trim(),
        phone: newWholesalerPhone.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (res.ok && data.wholesaler) {
      setWholesalers((prev) => [...prev, data.wholesaler]);
      setSupplierName(data.wholesaler.name);
      setNewWholesalerName("");
      setNewWholesalerPhone("");
      setShowNewWholesaler(false);
      router.refresh();
    }
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/dashboard/settings/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        homestayId,
        nameEn,
        nameHi: nameHi || nameEn,
        nameMr: nameMr || nameEn,
        category,
        pricePaise: Math.round(Number(sellRupees || 0) * 100),
        itemType,
        cuisineType: itemType === "IN_HOUSE" ? cuisineType : null,
        mealSlot: itemType === "IN_HOUSE" ? mealSlot : "ALL_DAY",
        unit,
        purchasePricePaise: Math.round(Number(purchaseRupees || 0) * 100),
        currentStock: itemType === "RETAIL" ? Number(currentStock || 0) : 0,
        lowStockLimit: itemType === "RETAIL" ? Number(lowStockLimit || 5) : 0,
        supplierName:
          itemType !== "IN_HOUSE" ? supplierName || undefined : undefined,
        barcode: barcode.trim() || undefined,
        searchKeywords: searchKeywords.trim() || undefined,
        subCategory: itemType === "IN_HOUSE" ? subCategory : undefined,
        prepTimeMins:
          itemType === "OUTSOURCED" ? Number(prepTimeMins || 0) : 0,
        imageUrl: imageUrl || undefined,
        showOnBookingSite: showOnSite,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error ?? "Failed to add item");
    } else {
      setMsg(`Added "${data.menuItem.name_en}" (${data.menuItem.item_type})!`);
      setNameEn("");
      setNameHi("");
      setNameMr("");
      setSearchKeywords("");
      setBarcode("");
      setImageUrl("");
      router.refresh();
    }
  }

  async function toggleField(
    menuItemId: string,
    patch: { isAvailable?: boolean; showOnBookingSite?: boolean }
  ) {
    await fetch("/api/dashboard/settings/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuItemId, ...patch }),
    });
    router.refresh();
  }

  async function submitWasteLog(e: React.FormEvent) {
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
        `Logged! Margin loss recorded: ${formatInr(data.log.loss_amount_paise)}`
      );
      router.refresh();
    } else {
      setWasteMsg(data.error ?? "Failed to log waste");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-stone-600">
          Add single items below or use 1-Click AI-Ready CSV/JSON Bulk Import:
        </span>
        <button
          type="button"
          onClick={() => setShowBulkImport((v) => !v)}
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
        >
          {showBulkImport ? "Hide Bulk Import" : "Bulk Import (CSV / JSON)"}
        </button>
      </div>

      {showBulkImport && (
        <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase text-amber-900">
              AI-Ready Bulk Product Import (CSV or JSON)
            </h3>
            <label className="cursor-pointer rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 shadow-xs">
              Upload .csv / .json
              <input
                type="file"
                accept=".csv,.json,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  f.text().then((txt) => setBulkText(txt));
                }}
              />
            </label>
          </div>
          <textarea
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white p-2.5 font-mono text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={previewBulkImport}
              className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Preview &amp; Validate
            </button>
            {bulkPreview.length > 0 && (
              <button
                type="button"
                disabled={!homestayId}
                onClick={() => void commitBulkImport()}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
              >
                Import {bulkPreview.length} Valid Items
              </button>
            )}
          </div>
          {bulkErrors.length > 0 && (
            <p className="text-xs font-semibold text-red-700">
              {bulkErrors.join(" | ")}
            </p>
          )}
          {bulkMsg && (
            <p className="text-xs font-semibold text-emerald-800">{bulkMsg}</p>
          )}
          {bulkPreview.length > 0 && (
            <div className="max-h-40 overflow-y-auto rounded-lg bg-white p-2 text-xs">
              {bulkPreview.map((p, i) => (
                <div
                  key={i}
                  className="flex justify-between border-b border-stone-100 py-1"
                >
                  <span>
                    <strong>{p.name}</strong> ({p.itemType} / {p.category})
                  </span>
                  <span className="font-mono">
                    {formatInr(p.pricePaise)}/{p.unit.toLowerCase()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <form onSubmit={addItem} className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["IN_HOUSE", "1. In-House Kitchen"],
              ["RETAIL", "2. Retail / Packaged"],
              ["OUTSOURCED", "3. Outsourced Supplier"],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              onClick={() => setItemType(t)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                itemType === t
                  ? "bg-amber-800 text-white"
                  : "border border-stone-300 text-stone-700 dark:border-stone-700 dark:text-stone-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            placeholder={
              itemType === "IN_HOUSE"
                ? "Dish Name (English)"
                : "Product / Item Name"
            }
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />
          <input
            type="text"
            placeholder="Search Keywords (e.g. surmai, kingfish, bisleri)"
            value={searchKeywords}
            onChange={(e) => setSearchKeywords(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />
          <input
            type="text"
            placeholder="Barcode / Short Code (e.g. 890123 / ST1)"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />
          <input
            type="number"
            required
            min={0}
            placeholder="Sale Price (INR)"
            value={sellRupees}
            onChange={(e) => setSellRupees(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />

          {itemType === "IN_HOUSE" && (
            <>
              <input
                type="text"
                placeholder="Name (Marathi - optional)"
                value={nameMr}
                onChange={(e) => setNameMr(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <input
                type="text"
                placeholder="Name (Hindi - optional)"
                value={nameHi}
                onChange={(e) => setNameHi(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              >
                <option value="FISH">Fish</option>
                <option value="CHICKEN">Chicken</option>
                <option value="VEG">Veg</option>
                <option value="MALVANI_NASHTA">Malvani Nashta</option>
              </select>
              <input
                type="text"
                placeholder="Sub Category (e.g. Thali, Starter, Curry)"
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <select
                value={cuisineType}
                onChange={(e) => setCuisineType(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              >
                <option value="MALVANI_AUTHENTIC">Malvani Authentic</option>
                <option value="INDIAN">Indian</option>
                <option value="CHINESE">Chinese</option>
                <option value="BEVERAGE">Beverage</option>
              </select>
              <select
                value={mealSlot}
                onChange={(e) => setMealSlot(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              >
                <option value="NASHTA">Nashta</option>
                <option value="LUNCH">Lunch</option>
                <option value="DINNER">Dinner</option>
                <option value="SNACKS">Snacks</option>
              </select>
            </>
          )}

          {itemType === "RETAIL" && (
            <>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              >
                <option value="PIECE">Piece</option>
                <option value="BOTTLE">Bottle</option>
                <option value="CAN">Can</option>
                <option value="PACK">Pack</option>
                <option value="KG">Kg</option>
                <option value="LITER">Liter</option>
              </select>
              <input
                type="number"
                min={0}
                placeholder="Purchase Price (INR)"
                value={purchaseRupees}
                onChange={(e) => setPurchaseRupees(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <input
                type="number"
                min={0}
                placeholder="Current Stock"
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <input
                type="number"
                min={0}
                placeholder="Low-Stock Alert Limit"
                value={lowStockLimit}
                onChange={(e) => setLowStockLimit(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <div className="flex gap-1.5 sm:col-span-2">
                <select
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
                >
                  <option value="">Select Wholesaler...</option>
                  {wholesalers.map((w) => (
                    <option key={w.id} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewWholesaler((v) => !v)}
                  className="shrink-0 rounded-lg bg-stone-800 px-3 py-2 text-xs font-semibold text-white"
                >
                  + New
                </button>
              </div>
              {showNewWholesaler && (
                <div className="flex flex-wrap gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 sm:col-span-2 lg:col-span-4">
                  <input
                    type="text"
                    placeholder="New Wholesaler Name"
                    value={newWholesalerName}
                    onChange={(e) => setNewWholesalerName(e.target.value)}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={newWholesalerPhone}
                    onChange={(e) => setNewWholesalerPhone(e.target.value)}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCreateWholesaler()}
                    className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Save Wholesaler
                  </button>
                </div>
              )}
            </>
          )}

          {itemType === "OUTSOURCED" && (
            <>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              >
                <option value="PLATE">Plate</option>
                <option value="PIECE">Piece</option>
                <option value="PACK">Pack</option>
                <option value="BOTTLE">Bottle</option>
              </select>
              <input
                type="text"
                placeholder="Supplier / Restaurant Name"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <input
                type="number"
                min={0}
                placeholder="Purchase Cost (INR)"
                value={purchaseRupees}
                onChange={(e) => setPurchaseRupees(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <input
                type="number"
                min={0}
                placeholder="Delivery Lead Time (mins)"
                value={prepTimeMins}
                onChange={(e) => setPrepTimeMins(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
            </>
          )}

          <input
            type="url"
            placeholder="Food Photo URL (optional)"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />

          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={showOnSite}
              onChange={(e) => setShowOnSite(e.target.checked)}
            />
            Show on Public Booking Site
          </label>
        </div>

        <button
          type="submit"
          disabled={!homestayId}
          className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50"
        >
          Add Inventory / Menu Item
        </button>
        {msg && <p className="text-xs font-semibold text-emerald-800">{msg}</p>}
      </form>

      <div className="divide-y divide-stone-100 dark:divide-stone-800">
        {items.map((m) => {
          const isLowStock =
            m.item_type === "RETAIL" && m.current_stock <= m.low_stock_limit;
          return (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <strong>{m.name_en}</strong>
                <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-stone-800">
                  {m.item_type}
                </span>
                <span>{formatInr(m.price_paise)}</span>
                {m.item_type === "RETAIL" && (
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      isLowStock
                        ? "bg-red-100 text-red-800"
                        : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    Stock: {m.current_stock} {m.unit}
                    {isLowStock ? " (LOW!)" : ""}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {editingId === m.id ? (
                  <>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-36 rounded border border-stone-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editPriceRupees}
                      onChange={(e) => setEditPriceRupees(e.target.value)}
                      className="w-20 rounded border border-stone-300 px-2 py-1 text-xs"
                    />
                    {m.item_type === "RETAIL" && (
                      <input
                        type="number"
                        min={0}
                        value={editStock}
                        onChange={(e) => setEditStock(e.target.value)}
                        className="w-16 rounded border border-stone-300 px-2 py-1 text-xs"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => void saveEditItem(m.id)}
                      className="rounded bg-amber-800 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(m.id);
                      setEditName(m.name_en);
                      setEditPriceRupees(String(m.price_paise / 100));
                      setEditStock(String(m.current_stock));
                    }}
                    className="rounded border border-stone-300 px-2.5 py-1 text-xs font-semibold text-stone-700"
                  >
                    Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    toggleField(m.id, {
                      showOnBookingSite: !m.show_on_booking_site,
                    })
                  }
                  className={`rounded px-2.5 py-1 text-xs font-semibold ${
                    m.show_on_booking_site
                      ? "bg-amber-100 text-amber-900"
                      : "bg-stone-200 text-stone-700"
                  }`}
                >
                  {m.show_on_booking_site ? "On Public Site" : "Internal Only"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    toggleField(m.id, { isAvailable: !m.is_available })
                  }
                  className={`rounded px-2.5 py-1 text-xs font-semibold ${
                    m.is_available
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-stone-200 text-stone-700"
                  }`}
                >
                  {m.is_available ? "Available" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(m)}
                  className="rounded bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Archive
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Daily Waste & Home-Use Logger */}
      <div className="border-t border-stone-200 pt-4 dark:border-stone-800">
        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
          Daily Outsourced Waste &amp; Home/Staff Use Logger
        </h3>
        <form
          onSubmit={submitWasteLog}
          className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-6"
        >
          <select
            value={wasteItemId}
            onChange={(e) => setWasteItemId(e.target.value)}
            className="col-span-2 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-800"
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name_en} ({i.item_type})
              </option>
            ))}
          </select>
          <DateInputDDMMYYYY
            ariaLabel="Waste log date"
            value={logDate}
            onChange={(val) => setLogDate(val)}
            className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-800"
          />
          <input
            type="number"
            min={0}
            placeholder="Wasted Qty"
            value={wastedQty}
            onChange={(e) => setWastedQty(e.target.value)}
            className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-800"
          />
          <input
            type="number"
            min={0}
            placeholder="Home Use Qty"
            value={homeUseQty}
            onChange={(e) => setHomeUseQty(e.target.value)}
            className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-800"
          />
          <button
            type="submit"
            disabled={!homestayId || !wasteItemId}
            className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Log Settlement
          </button>
        </form>
        {wasteMsg && (
          <p className="mt-2 text-xs font-semibold text-amber-800">
            {wasteMsg}
          </p>
        )}
      </div>

      <DeleteLockModal
        open={Boolean(deleteTarget)}
        entityLabel="Menu / Inventory Item"
        itemName={deleteTarget?.name_en ?? ""}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async ({ confirmPhrase, reason }) => {
          if (!deleteTarget) return { ok: false, error: "No item selected" };
          const res = await fetch("/api/dashboard/settings/menu", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: deleteTarget.id,
              confirmPhrase,
              reason,
            }),
          });
          const data = await res.json();
          if (!res.ok) return { ok: false, error: data.error };
          router.refresh();
          return { ok: true };
        }}
      />
    </div>
  );
}
