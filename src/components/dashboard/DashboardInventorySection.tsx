"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export interface DashboardRoomItem {
  id: string;
  homestay_id: string;
  item_code: string | null;
  name: string;
  room_number: string;
  category: "AC" | "NON_AC";
  room_category: "Standard" | "Deluxe" | "Family" | "Cottage";
  default_ac_mode: "AC" | "NON_AC";
  base_rate_paise: number;
  allow_ac_switch: boolean;
  non_ac_rate_paise: number | null;
  max_adults: number;
  search_keywords: string | null;
  is_active: boolean;
}

export interface DashboardMenuItem {
  id: string;
  homestay_id: string;
  item_code: string | null;
  name_en: string;
  category: "FISH" | "CHICKEN" | "VEG" | "MALVANI_NASHTA";
  item_type: "IN_HOUSE" | "RETAIL" | "OUTSOURCED";
  cuisine_type: "MALVANI_AUTHENTIC" | "INDIAN" | "CHINESE" | "BEVERAGE" | "OTHER" | null;
  unit: "PLATE" | "BOTTLE" | "CAN" | "PIECE" | "PACK" | "KG" | "LITER" | "GLASS" | "THALI" | "NIGHT";
  pieces_or_portion: string | null;
  price_paise: number;
  manual_price_on_bill: boolean;
  is_price_editable: boolean;
  search_keywords: string | null;
  is_available: boolean;
}

type FilterTab = "ALL" | "ROOM" | "FOOD" | "BEVERAGE" | "ADDON";
type AddCategory = "ROOM" | "FOOD" | "BEVERAGE" | "ADDON";

export default function DashboardInventorySection({
  homestayId,
  rooms,
  menuItems,
}: {
  homestayId: string;
  rooms: DashboardRoomItem[];
  menuItems: DashboardMenuItem[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Add Form State
  const [addCat, setAddCat] = useState<AddCategory>("FOOD");
  const [addCode, setAddCode] = useState("FD-");
  const [addName, setAddName] = useState("");
  const [addKeywords, setAddKeywords] = useState("");
  // Room fields
  const [addRoomNumber, setAddRoomNumber] = useState("");
  const [addRoomCat, setAddRoomCat] = useState<"Standard" | "Deluxe" | "Family" | "Cottage">("Standard");
  const [addMaxGuests, setAddMaxGuests] = useState("3");
  const [addDefaultAc, setAddDefaultAc] = useState<"AC" | "NON_AC">("AC");
  const [addAcRate, setAddAcRate] = useState("1800");
  const [addNonAcRate, setAddNonAcRate] = useState("1200");
  // Food/Beverage fields
  const [addUnit, setAddUnit] = useState<"PLATE" | "BOTTLE" | "GLASS" | "THALI" | "PIECE" | "PACK" | "KG">("PLATE");
  const [addPortion, setAddPortion] = useState("");
  const [addFoodType, setAddFoodType] = useState<"VEG" | "CHICKEN" | "FISH" | "MALVANI_NASHTA">("VEG");
  const [addBasePrice, setAddBasePrice] = useState("100");
  const [addManualPrice, setAddManualPrice] = useState(false);
  const [addBusy, setAddBusy] = useState(false);

  // Inline Edits State
  const [roomEdits, setRoomEdits] = useState<
    Record<string, { acRupees: string; nonAcRupees: string; defaultAcMode: "AC" | "NON_AC"; isActive: boolean }>
  >({});
  const [menuEdits, setMenuEdits] = useState<
    Record<string, { priceRupees: string; isAvailable: boolean }>
  >({});

  function handleSelectAddCategory(cat: AddCategory) {
    setAddCat(cat);
    const prefix =
      cat === "ROOM" ? "RM-" : cat === "BEVERAGE" ? "BV-" : cat === "ADDON" ? "AD-" : "FD-";
    setAddCode(prefix);
    if (cat === "BEVERAGE") {
      setAddUnit("BOTTLE");
    } else if (cat === "FOOD") {
      setAddUnit("PLATE");
    } else {
      setAddUnit("PIECE");
    }
  }

  function classifyMenuItem(m: DashboardMenuItem): "FOOD" | "BEVERAGE" | "ADDON" {
    if (
      m.cuisine_type === "BEVERAGE" ||
      m.unit === "BOTTLE" ||
      m.unit === "GLASS" ||
      m.unit === "CAN" ||
      (m.item_code ?? "").toUpperCase().startsWith("BV-")
    ) {
      return "BEVERAGE";
    }
    if ((m.item_code ?? "").toUpperCase().startsWith("AD-")) {
      return "ADDON";
    }
    return "FOOD";
  }

  const filteredRooms = useMemo(() => {
    if (activeTab !== "ALL" && activeTab !== "ROOM") return [];
    const q = search.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.room_number.toLowerCase().includes(q) ||
        (r.item_code ?? "").toLowerCase().includes(q) ||
        (r.search_keywords ?? "").toLowerCase().includes(q)
    );
  }, [rooms, activeTab, search]);

  const filteredMenu = useMemo(() => {
    if (activeTab === "ROOM") return [];
    const q = search.trim().toLowerCase();
    return menuItems.filter((m) => {
      const cat = classifyMenuItem(m);
      if (activeTab !== "ALL" && cat !== activeTab) return false;
      if (!q) return true;
      return (
        m.name_en.toLowerCase().includes(q) ||
        (m.item_code ?? "").toLowerCase().includes(q) ||
        (m.search_keywords ?? "").toLowerCase().includes(q) ||
        (m.pieces_or_portion ?? "").toLowerCase().includes(q)
      );
    });
  }, [menuItems, activeTab, search]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAddBusy(true);
    setToast(null);
    try {
      if (addCat === "ROOM") {
        const res = await fetch("/api/dashboard/settings/rooms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            homestayId,
            itemCode: addCode.trim() || undefined,
            name: addName.trim() || `Room ${addRoomNumber.trim()}`,
            roomNumber: addRoomNumber.trim(),
            category: addDefaultAc,
            roomCategory: addRoomCat,
            defaultAcMode: addDefaultAc,
            maxAdults: Math.max(1, Number(addMaxGuests) || 2),
            maxChildren: 2,
            baseRatePaise: Math.max(100, Math.round((Number(addAcRate) || 1800) * 100)),
            allowAcSwitch: true,
            nonAcRatePaise: Math.max(100, Math.round((Number(addNonAcRate) || 1200) * 100)),
            searchKeywords: addKeywords.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast(data.error ?? "Failed to add room");
          return;
        }
        setToast(`Room ${addRoomNumber} added to inventory.`);
      } else {
        const res = await fetch("/api/dashboard/settings/menu", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            homestayId,
            itemCode: addCode.trim() || undefined,
            nameEn: addName.trim(),
            nameHi: addName.trim(),
            nameMr: addName.trim(),
            category: addFoodType,
            itemType: addCat === "BEVERAGE" ? "RETAIL" : "IN_HOUSE",
            cuisineType: addCat === "BEVERAGE" ? "BEVERAGE" : "MALVANI_AUTHENTIC",
            unit: addUnit,
            piecesOrPortion: addPortion.trim() || undefined,
            pricePaise: addManualPrice ? 0 : Math.max(0, Math.round((Number(addBasePrice) || 0) * 100)),
            manualPriceOnBill: addManualPrice || Number(addBasePrice) === 0,
            isPriceEditable: true,
            searchKeywords: addKeywords.trim() || undefined,
            showOnBookingSite: addCat === "FOOD",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast(data.error ?? "Failed to add item");
          return;
        }
        setToast(`${addName.trim()} added to catalog.`);
      }
      setAddName("");
      setAddRoomNumber("");
      setAddKeywords("");
      setAddPortion("");
      setShowAddForm(false);
      router.refresh();
    } finally {
      setAddBusy(false);
    }
  }

  async function saveRoomInline(r: DashboardRoomItem) {
    const edit = roomEdits[r.id];
    const acPaise = Math.max(
      100,
      Math.round((Number(edit?.acRupees ?? r.base_rate_paise / 100) || 100) * 100)
    );
    const nonAcPaise = Math.max(
      100,
      Math.round(
        (Number(edit?.nonAcRupees ?? (r.non_ac_rate_paise ?? r.base_rate_paise) / 100) || 100) * 100
      )
    );
    const defaultAcMode = edit?.defaultAcMode ?? r.default_ac_mode;
    const isActive = edit?.isActive ?? r.is_active;

    setSavingId(r.id);
    try {
      const res = await fetch("/api/dashboard/settings/rooms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: r.id,
          baseRatePaise: acPaise,
          nonAcRatePaise: nonAcPaise,
          allowAcSwitch: true,
          defaultAcMode,
          isActive,
        }),
      });
      if (res.ok) {
        setToast(`Saved ${r.item_code || r.room_number} rates & mode.`);
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        setToast(d.error ?? "Failed to update room");
      }
    } finally {
      setSavingId(null);
    }
  }

  async function saveMenuInline(m: DashboardMenuItem) {
    const edit = menuEdits[m.id];
    const pricePaise = Math.max(
      0,
      Math.round((Number(edit?.priceRupees ?? m.price_paise / 100) || 0) * 100)
    );
    const isAvailable = edit?.isAvailable ?? m.is_available;

    setSavingId(m.id);
    try {
      const res = await fetch("/api/dashboard/settings/menu", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menuItemId: m.id,
          pricePaise,
          isAvailable,
        }),
      });
      if (res.ok) {
        setToast(`Saved ${m.item_code || m.name_en}.`);
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        setToast(d.error ?? "Failed to update item");
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm dark:border-[#292524] dark:bg-[#1C1917]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
            Inventory &amp; Menu Catalog
          </h2>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            Inline edit AC/Non-AC room rates, food/beverage prices, and active status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="rounded-lg bg-[#92400E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#B45309] dark:bg-[#F59E0B] dark:text-[#291300]"
        >
          {showAddForm ? "Close Form" : "+ Add Room / Item"}
        </button>
      </div>

      {toast && (
        <div className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {toast}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="mt-4 space-y-3 rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] p-4 dark:border-[#292524] dark:bg-[#141210]"
        >
          <div className="flex flex-wrap items-center gap-2">
            {(["ROOM", "FOOD", "BEVERAGE", "ADDON"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectAddCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  addCat === cat
                    ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                    : "border border-[#E7E5E4] bg-white text-[#57534E] dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#A8A29E]"
                }`}
              >
                {cat === "ROOM"
                  ? "Room"
                  : cat === "FOOD"
                    ? "Food"
                    : cat === "BEVERAGE"
                      ? "Beverage"
                      : "Add-on"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
              Item Code (SKU)
              <input
                type="text"
                value={addCode}
                onChange={(e) => setAddCode(e.target.value)}
                placeholder="RM-104 / FD-..."
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
              />
            </label>
            <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E] sm:col-span-2">
              Display Name *
              <input
                type="text"
                required
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder={addCat === "ROOM" ? "e.g. Room 4" : "e.g. Pomfret Fry"}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
              />
            </label>
            <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
              Search Keywords
              <input
                type="text"
                value={addKeywords}
                onChange={(e) => setAddKeywords(e.target.value)}
                placeholder="comma, separated, tags"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
              />
            </label>
          </div>

          {addCat === "ROOM" ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Room # *
                <input
                  type="text"
                  required
                  value={addRoomNumber}
                  onChange={(e) => setAddRoomNumber(e.target.value)}
                  placeholder="104"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Room Category
                <select
                  value={addRoomCat}
                  onChange={(e) =>
                    setAddRoomCat(e.target.value as "Standard" | "Deluxe" | "Family" | "Cottage")
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                >
                  <option value="Standard">Standard</option>
                  <option value="Deluxe">Deluxe</option>
                  <option value="Family">Family</option>
                  <option value="Cottage">Cottage</option>
                </select>
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Default Mode
                <select
                  value={addDefaultAc}
                  onChange={(e) => setAddDefaultAc(e.target.value as "AC" | "NON_AC")}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                >
                  <option value="AC">AC</option>
                  <option value="NON_AC">Non-AC</option>
                </select>
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                AC Rate (₹)
                <input
                  type="number"
                  min={1}
                  required
                  value={addAcRate}
                  onChange={(e) => setAddAcRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Non-AC Rate (₹)
                <input
                  type="number"
                  min={1}
                  required
                  value={addNonAcRate}
                  onChange={(e) => setAddNonAcRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Max Guests
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={addMaxGuests}
                  onChange={(e) => setAddMaxGuests(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Unit
                <select
                  value={addUnit}
                  onChange={(e) =>
                    setAddUnit(
                      e.target.value as "PLATE" | "BOTTLE" | "GLASS" | "THALI" | "PIECE" | "PACK" | "KG"
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                >
                  <option value="PLATE">Plate</option>
                  <option value="THALI">Thali</option>
                  <option value="BOTTLE">Bottle</option>
                  <option value="GLASS">Glass</option>
                  <option value="PIECE">Piece</option>
                  <option value="PACK">Pack</option>
                  <option value="KG">Kg</option>
                </select>
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Portion / Size
                <input
                  type="text"
                  value={addPortion}
                  onChange={(e) => setAddPortion(e.target.value)}
                  placeholder="Small Plate / 1L"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Food Tag
                <select
                  value={addFoodType}
                  onChange={(e) =>
                    setAddFoodType(e.target.value as "VEG" | "CHICKEN" | "FISH" | "MALVANI_NASHTA")
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                >
                  <option value="VEG">Veg / Beverage</option>
                  <option value="FISH">Fish</option>
                  <option value="CHICKEN">Chicken</option>
                  <option value="MALVANI_NASHTA">Malvani Nashta</option>
                </select>
              </label>
              <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Base Price (₹)
                <input
                  type="number"
                  min={0}
                  disabled={addManualPrice}
                  value={addManualPrice ? "0" : addBasePrice}
                  onChange={(e) => setAddBasePrice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs disabled:opacity-50 dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
                />
              </label>
              <label className="flex items-center gap-2 pt-5 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                <input
                  type="checkbox"
                  checked={addManualPrice}
                  onChange={(e) => setAddManualPrice(e.target.checked)}
                  className="rounded"
                />
                Manual Price on Bill
              </label>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={addBusy}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {addBusy ? "Saving..." : "Save to Catalog"}
            </button>
          </div>
        </form>
      )}

      {/* Tabs & Search */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["ALL", "All"],
              ["ROOM", "Rooms"],
              ["FOOD", "Food"],
              ["BEVERAGE", "Beverages"],
              ["ADDON", "Add-ons"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === key
                  ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                  : "bg-[#F5F5F4] text-[#57534E] hover:bg-[#E7E5E4] dark:bg-[#292524] dark:text-[#A8A29E]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search code (RM-101, FD-SLD-S), name, or keywords..."
          className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs sm:w-72 dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
        />
      </div>

      {/* Unified Inventory Table */}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E7E5E4] bg-[#F5F5F4] uppercase text-[#57534E] dark:border-[#292524] dark:bg-[#292524] dark:text-[#A8A29E]">
            <tr>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Name / Details</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Mode / Unit</th>
              <th className="px-3 py-2">Rates (₹)</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E5E4] dark:divide-[#292524]">
            {filteredRooms.map((r) => {
              const edit = roomEdits[r.id];
              const acVal = edit?.acRupees ?? String(Math.round(r.base_rate_paise / 100));
              const nonAcVal =
                edit?.nonAcRupees ??
                String(Math.round((r.non_ac_rate_paise ?? r.base_rate_paise) / 100));
              const modeVal = edit?.defaultAcMode ?? r.default_ac_mode ?? "AC";
              const activeVal = edit?.isActive ?? r.is_active;

              return (
                <tr key={r.id} className="hover:bg-[#FAFAF9] dark:hover:bg-[#292524]/60">
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#92400E] dark:text-[#F59E0B]">
                    {r.item_code || `RM-${r.room_number}`}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                      {r.name} (#{r.room_number})
                    </div>
                    <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                      {r.room_category} &middot; Max {r.max_adults} guests
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      ROOM
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setRoomEdits((prev) => ({
                          ...prev,
                          [r.id]: {
                            acRupees: acVal,
                            nonAcRupees: nonAcVal,
                            defaultAcMode: modeVal === "AC" ? "NON_AC" : "AC",
                            isActive: activeVal,
                          },
                        }))
                      }
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                        modeVal === "AC"
                          ? "bg-sky-100 text-sky-900"
                          : "bg-stone-200 text-stone-800"
                      }`}
                    >
                      {modeVal === "AC" ? "AC Mode" : "Non-AC Mode"}
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[11px]">
                        AC:
                        <input
                          type="number"
                          min={1}
                          value={acVal}
                          onChange={(e) =>
                            setRoomEdits((prev) => ({
                              ...prev,
                              [r.id]: {
                                acRupees: e.target.value,
                                nonAcRupees: nonAcVal,
                                defaultAcMode: modeVal,
                                isActive: activeVal,
                              },
                            }))
                          }
                          className="w-16 rounded border border-stone-300 px-1.5 py-1 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[11px]">
                        Non-AC:
                        <input
                          type="number"
                          min={1}
                          value={nonAcVal}
                          onChange={(e) =>
                            setRoomEdits((prev) => ({
                              ...prev,
                              [r.id]: {
                                acRupees: acVal,
                                nonAcRupees: e.target.value,
                                defaultAcMode: modeVal,
                                isActive: activeVal,
                              },
                            }))
                          }
                          className="w-16 rounded border border-stone-300 px-1.5 py-1 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                        />
                      </label>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setRoomEdits((prev) => ({
                          ...prev,
                          [r.id]: {
                            acRupees: acVal,
                            nonAcRupees: nonAcVal,
                            defaultAcMode: modeVal,
                            isActive: !activeVal,
                          },
                        }))
                      }
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        activeVal
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {activeVal ? "ACTIVE" : "INACTIVE"}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={savingId === r.id}
                      onClick={() => saveRoomInline(r)}
                      className="rounded-lg bg-[#92400E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
                    >
                      {savingId === r.id ? "..." : "Save"}
                    </button>
                  </td>
                </tr>
              );
            })}

            {filteredMenu.map((m) => {
              const edit = menuEdits[m.id];
              const priceVal = edit?.priceRupees ?? String(Math.round(m.price_paise / 100));
              const availVal = edit?.isAvailable ?? m.is_available;
              const catLabel = classifyMenuItem(m);

              return (
                <tr key={m.id} className="hover:bg-[#FAFAF9] dark:hover:bg-[#292524]/60">
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#57534E] dark:text-[#A8A29E]">
                    {m.item_code || "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                      {m.name_en}
                    </div>
                    {m.search_keywords && (
                      <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                        {m.search_keywords}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-800 dark:bg-[#292524] dark:text-[#F5F5F4]">
                      {catLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[11px]">
                    {m.pieces_or_portion || m.unit}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        value={priceVal}
                        onChange={(e) =>
                          setMenuEdits((prev) => ({
                            ...prev,
                            [m.id]: {
                              priceRupees: e.target.value,
                              isAvailable: availVal,
                            },
                          }))
                        }
                        className="w-20 rounded border border-stone-300 px-2 py-1 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                      {(m.manual_price_on_bill || Number(priceVal) === 0) && (
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                          Manual
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setMenuEdits((prev) => ({
                          ...prev,
                          [m.id]: {
                            priceRupees: priceVal,
                            isAvailable: !availVal,
                          },
                        }))
                      }
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        availVal
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {availVal ? "ACTIVE" : "INACTIVE"}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={savingId === m.id}
                      onClick={() => saveMenuInline(m)}
                      className="rounded-lg bg-[#92400E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
                    >
                      {savingId === m.id ? "..." : "Save"}
                    </button>
                  </td>
                </tr>
              );
            })}

            {filteredRooms.length === 0 && filteredMenu.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-xs text-[#57534E]">
                  No inventory items match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
