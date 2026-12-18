"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Settings } from "lucide-react";
import {
  buildFoodAutoFill,
  buildRoomAutoFill,
  nextIncrementedCode,
} from "@/lib/inventory-autofill";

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
  extra_adult_rate_paise: number;
  base_capacity?: number;
  max_capacity?: number;
  extra_bed_allowed?: boolean;
  extra_bed_rate?: number;
  show_on_booking_page?: boolean;
  image_url?: string | null;
  max_adults: number;
  bed_type: "KING" | "QUEEN" | "TWIN" | "EXTRA_MATTRESS";
  description: string | null;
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
  cuisine_type:
    | "MALVANI_AUTHENTIC"
    | "INDIAN"
    | "CHINESE"
    | "BEVERAGE"
    | "OTHER"
    | null;
  sub_category: string | null;
  unit:
    | "PLATE"
    | "BOTTLE"
    | "CAN"
    | "PIECE"
    | "PACK"
    | "KG"
    | "LITER"
    | "GLASS"
    | "THALI"
    | "CUP"
    | "NIGHT";
  pieces_or_portion: string | null;
  price_paise: number;
  manual_price_on_bill: boolean;
  is_price_editable: boolean;
  search_keywords: string | null;
  image_url?: string | null;
  show_on_booking_page?: boolean;
  is_available: boolean;
}

type FilterTab = "ALL" | "ROOM" | "FOOD" | "BEVERAGE" | "ADDON";
type DrawerCategory = "ROOM" | "FOOD" | "BEVERAGE" | "ADDON";
type DrawerMode = "CREATE" | "EDIT" | "DUPLICATE";
type DietType = "VEG" | "NON_VEG" | "BEVERAGE";

interface DeleteTarget {
  kind: "ROOM" | "MENU";
  id: string;
  name: string;
  code: string;
}

export default function DashboardInventorySection({
  homestayId,
  rooms,
  menuItems,
  initialTab = "ALL",
}: {
  homestayId: string;
  rooms: DashboardRoomItem[];
  menuItems: DashboardMenuItem[];
  initialTab?: FilterTab;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FilterTab>(initialTab);
  const [sectionPrefsOpen, setSectionPrefsOpen] = useState(false);
  const [showInactive, setShowInactive] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Slide-over Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>("CREATE");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drawerCat, setDrawerCat] = useState<DrawerCategory>("FOOD");
  const [formCode, setFormCode] = useState("FD-");
  const [formName, setFormName] = useState("");
  const [formKeywords, setFormKeywords] = useState("");
  const [manualCodeTouched, setManualCodeTouched] = useState(false);
  const [manualNameTouched, setManualNameTouched] = useState(false);
  const [manualKeywordsTouched, setManualKeywordsTouched] = useState(false);

  // Room Drawer fields
  const [formRoomNumber, setFormRoomNumber] = useState("");
  const [formRoomCat, setFormRoomCat] = useState<
    "Standard" | "Deluxe" | "Family" | "Cottage"
  >("Standard");
  const [formMaxGuests, setFormMaxGuests] = useState("3");
  const [formDefaultAc, setFormDefaultAc] = useState<"AC" | "NON_AC">("AC");
  const [formAcRate, setFormAcRate] = useState("1800");
  const [formNonAcRate, setFormNonAcRate] = useState("1200");
  const [formExtraGuestRate, setFormExtraGuestRate] = useState("500");
  const [formBedType, setFormBedType] = useState<
    "KING" | "QUEEN" | "TWIN" | "EXTRA_MATTRESS"
  >("QUEEN");
  const [formBedNote, setFormBedNote] = useState("1 Double Bed");
  const [formBaseCapacity, setFormBaseCapacity] = useState("2");
  const [formMaxCapacity, setFormMaxCapacity] = useState("3");
  const [formExtraBedAllowed, setFormExtraBedAllowed] = useState(true);
  const [formExtraBedRate, setFormExtraBedRate] = useState("500");
  const [formShowOnBookingPage, setFormShowOnBookingPage] = useState(true);
  const [formImageUrl, setFormImageUrl] = useState("");

  // Food / Beverage Drawer fields
  const [formDietType, setFormDietType] = useState<DietType>("VEG");
  const [formSubCategory, setFormSubCategory] = useState("Thali");
  const [formUnit, setFormUnit] = useState<
    "PLATE" | "THALI" | "PIECE" | "GLASS" | "BOTTLE" | "CUP"
  >("PLATE");
  const [formPortion, setFormPortion] = useState("");
  const [formBasePrice, setFormBasePrice] = useState("100");
  const [formManualPrice, setFormManualPrice] = useState(false);
  const [drawerBusy, setDrawerBusy] = useState(false);

  // Inline Edits State
  const [roomEdits, setRoomEdits] = useState<
    Record<
      string,
      {
        acRupees: string;
        nonAcRupees: string;
        defaultAcMode: "AC" | "NON_AC";
        isActive: boolean;
      }
    >
  >({});
  const [menuEdits, setMenuEdits] = useState<
    Record<string, { priceRupees: string; isAvailable: boolean }>
  >({});

  // Safe Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteChecking, setDeleteChecking] = useState(false);
  const [deleteLinkedCount, setDeleteLinkedCount] = useState(0);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        setDeleteTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const allExistingCodes = useMemo(() => {
    return [
      ...rooms.map((r) => r.item_code || `RM-${r.room_number}`),
      ...menuItems.map((m) => m.item_code).filter((c): c is string => Boolean(c)),
    ];
  }, [rooms, menuItems]);

  function classifyMenuItem(m: DashboardMenuItem): "FOOD" | "BEVERAGE" | "ADDON" {
    if (
      m.cuisine_type === "BEVERAGE" ||
      m.unit === "BOTTLE" ||
      m.unit === "GLASS" ||
      m.unit === "CUP" ||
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

  function inferDietType(m: DashboardMenuItem): DietType {
    if (m.category === "FISH" || m.category === "CHICKEN") return "NON_VEG";
    return "VEG";
  }

  function openCreateDrawer(cat: DrawerCategory = "FOOD") {
    setDrawerMode("CREATE");
    setEditingId(null);
    setDrawerCat(cat);
    setManualCodeTouched(false);
    setManualNameTouched(false);
    setManualKeywordsTouched(false);
    setFormCode(
      cat === "ROOM"
        ? "RM-"
        : cat === "BEVERAGE"
          ? "BV-"
          : cat === "ADDON"
            ? "AD-"
            : "FD-"
    );
    setFormName("");
    setFormKeywords("");
    setFormRoomNumber("");
    setFormRoomCat("Standard");
    setFormMaxGuests("3");
    setFormDefaultAc("AC");
    setFormAcRate("1800");
    setFormNonAcRate("1200");
    setFormExtraGuestRate("500");
    setFormBedType("QUEEN");
    setFormBedNote("1 Double Bed");
    setFormBaseCapacity("2");
    setFormMaxCapacity("3");
    setFormExtraBedAllowed(true);
    setFormExtraBedRate("500");
    setFormShowOnBookingPage(cat !== "BEVERAGE");
    setFormImageUrl("");
    setFormDietType(cat === "BEVERAGE" ? "BEVERAGE" : "VEG");
    setFormSubCategory(cat === "BEVERAGE" ? "Drinks" : "Thali");
    setFormUnit(cat === "BEVERAGE" ? "BOTTLE" : "PLATE");
    setFormPortion("");
    setFormBasePrice("100");
    setFormManualPrice(false);
    setDrawerOpen(true);
  }

  function openRoomDrawer(r: DashboardRoomItem, mode: "EDIT" | "DUPLICATE") {
    setDrawerMode(mode);
    setEditingId(mode === "EDIT" ? r.id : null);
    setDrawerCat("ROOM");
    setManualCodeTouched(true);
    setManualNameTouched(true);
    setManualKeywordsTouched(true);

    const baseRoomNum = r.room_number;
    const nextRoomNum =
      mode === "DUPLICATE"
        ? nextIncrementedCode(baseRoomNum, rooms.map((x) => x.room_number))
        : baseRoomNum;
    const nextCode =
      mode === "DUPLICATE"
        ? nextIncrementedCode(
            r.item_code || `RM-${r.room_number}`,
            allExistingCodes
          )
        : r.item_code || `RM-${r.room_number}`;

    setFormRoomNumber(nextRoomNum);
    setFormCode(nextCode);
    setFormName(mode === "DUPLICATE" ? `Room ${nextRoomNum}` : r.name);
    setFormKeywords(
      mode === "DUPLICATE"
        ? buildRoomAutoFill(nextRoomNum).searchKeywords
        : r.search_keywords ?? ""
    );
    setFormRoomCat(r.room_category ?? "Standard");
    setFormMaxGuests(String(r.max_adults ?? 3));
    setFormDefaultAc(r.default_ac_mode ?? "AC");
    setFormAcRate(String(Math.round(r.base_rate_paise / 100)));
    setFormNonAcRate(
      String(Math.round((r.non_ac_rate_paise ?? r.base_rate_paise) / 100))
    );
    setFormExtraGuestRate(
      String(Math.round((r.extra_adult_rate_paise ?? 0) / 100))
    );
    setFormBedType(r.bed_type ?? "QUEEN");
    setFormBedNote(r.description ?? "1 Double Bed");
    setFormBaseCapacity(String(r.base_capacity ?? 2));
    setFormMaxCapacity(String(r.max_capacity ?? r.max_adults ?? 3));
    setFormExtraBedAllowed(r.extra_bed_allowed ?? true);
    setFormExtraBedRate(String(r.extra_bed_rate ?? 500));
    setFormShowOnBookingPage(r.show_on_booking_page ?? true);
    setFormImageUrl(r.image_url ?? "");
    setDrawerOpen(true);
  }

  function openMenuDrawer(m: DashboardMenuItem, mode: "EDIT" | "DUPLICATE") {
    const cat = classifyMenuItem(m);
    setDrawerMode(mode);
    setEditingId(mode === "EDIT" ? m.id : null);
    setDrawerCat(cat);
    setManualCodeTouched(true);
    setManualNameTouched(true);
    setManualKeywordsTouched(true);

    const nextCode =
      mode === "DUPLICATE"
        ? nextIncrementedCode(
            m.item_code || (cat === "BEVERAGE" ? "BV-01" : "FD-01"),
            allExistingCodes
          )
        : m.item_code ?? "";

    setFormCode(nextCode);
    setFormName(mode === "DUPLICATE" ? `${m.name_en} Copy` : m.name_en);
    setFormKeywords(m.search_keywords ?? "");
    setFormDietType(inferDietType(m));
    setFormSubCategory(
      m.sub_category || (cat === "BEVERAGE" ? "Drinks" : "Thali")
    );
    const validUnits = ["PLATE", "THALI", "PIECE", "GLASS", "BOTTLE"] as const;
    const matchedUnit = validUnits.includes(
      m.unit as (typeof validUnits)[number]
    )
      ? (m.unit as (typeof validUnits)[number])
      : "PLATE";
    setFormUnit(matchedUnit);
    setFormPortion(m.pieces_or_portion ?? "");
    setFormBasePrice(String(Math.round(m.price_paise / 100)));
    setFormManualPrice(m.manual_price_on_bill);
    setFormShowOnBookingPage(m.show_on_booking_page ?? true);
    setFormImageUrl(m.image_url ?? "");
    setDrawerOpen(true);
  }

  function handleRoomNumberChange(val: string) {
    setFormRoomNumber(val);
    if (drawerMode === "CREATE" && drawerCat === "ROOM") {
      const auto = buildRoomAutoFill(val);
      if (!manualCodeTouched) setFormCode(auto.itemCode);
      if (!manualNameTouched) setFormName(auto.name);
      if (!manualKeywordsTouched) setFormKeywords(auto.searchKeywords);
    }
  }

  function handleDisplayNameChange(val: string) {
    setFormName(val);
    setManualNameTouched(true);
    if (drawerMode === "CREATE" && drawerCat !== "ROOM") {
      const auto = buildFoodAutoFill(val, drawerCat, allExistingCodes);
      if (!manualCodeTouched) setFormCode(auto.itemCode);
      if (!manualKeywordsTouched) setFormKeywords(auto.searchKeywords);
    }
  }

  async function handleDrawerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDrawerBusy(true);
    setToast(null);
    try {
      if (drawerCat === "ROOM") {
        const isEdit = drawerMode === "EDIT" && editingId;
        const payload = {
          ...(isEdit ? { roomId: editingId } : { homestayId }),
          itemCode: formCode.trim() || undefined,
          name: formName.trim() || `Room ${formRoomNumber.trim()}`,
          roomNumber: formRoomNumber.trim(),
          category: formDefaultAc,
          roomCategory: formRoomCat,
          defaultAcMode: formDefaultAc,
          maxAdults: Math.max(1, Number(formMaxGuests) || 2),
          ...(isEdit ? {} : { maxChildren: 2 }),
          baseRatePaise: Math.max(
            100,
            Math.round((Number(formAcRate) || 1800) * 100)
          ),
          allowAcSwitch: true,
          nonAcRatePaise: Math.max(
            100,
            Math.round((Number(formNonAcRate) || 1200) * 100)
          ),
          extraAdultRatePaise: Math.max(
            0,
            Math.round((Number(formExtraGuestRate) || 0) * 100)
          ),
          baseCapacity: Math.max(1, Number(formBaseCapacity) || 2),
          maxCapacity: Math.max(1, Number(formMaxCapacity) || 3),
          extraBedAllowed: formExtraBedAllowed,
          extraBedRate: Math.max(0, Number(formExtraBedRate) || 0),
          showOnBookingPage: formShowOnBookingPage,
          imageUrl: formImageUrl.trim() || null,
          bedType: formBedType,
          description: formBedNote.trim() || undefined,
          searchKeywords: formKeywords.trim() || undefined,
        };
        const res = await fetch("/api/dashboard/settings/rooms", {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          const fieldSummary =
            data.details && typeof data.details === "object"
              ? Object.entries(data.details as Record<string, string[]>)
                  .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`)
                  .join(" | ")
              : "";
          setToast(
            fieldSummary
              ? `${data.error ?? "Failed to save room"} (${fieldSummary})`
              : (data.error ?? "Failed to save room")
          );
          return;
        }
        setToast(
          isEdit
            ? `Updated ${formName.trim()} in catalog.`
            : `Added ${formName.trim()} to catalog.`
        );
      } else {
        const isEdit = drawerMode === "EDIT" && editingId;
        const mappedCategory =
          formDietType === "NON_VEG"
            ? formName.toLowerCase().includes("chicken")
              ? "CHICKEN"
              : "FISH"
            : formSubCategory === "Breakfast"
              ? "MALVANI_NASHTA"
              : "VEG";
        const mappedCuisine =
          formDietType === "BEVERAGE" || drawerCat === "BEVERAGE"
            ? "BEVERAGE"
            : "MALVANI_AUTHENTIC";
        const mappedItemType =
          formDietType === "BEVERAGE" || drawerCat === "BEVERAGE"
            ? "RETAIL"
            : "IN_HOUSE";

        const payload = isEdit
          ? {
              menuItemId: editingId,
              itemCode: formCode.trim() || null,
              nameEn: formName.trim(),
              category: mappedCategory,
              itemType: mappedItemType,
              cuisineType: mappedCuisine,
              subCategory: formSubCategory || null,
              unit: formUnit,
              piecesOrPortion: formPortion.trim() || null,
              pricePaise: formManualPrice
                ? 0
                : Math.max(0, Math.round((Number(formBasePrice) || 0) * 100)),
              manualPriceOnBill: formManualPrice || Number(formBasePrice) === 0,
              searchKeywords: formKeywords.trim() || null,
              showOnBookingPage: formShowOnBookingPage,
              showOnBookingSite: formShowOnBookingPage,
              imageUrl: formImageUrl.trim() || null,
            }
          : {
              homestayId,
              itemCode: formCode.trim() || undefined,
              nameEn: formName.trim(),
              nameHi: formName.trim(),
              nameMr: formName.trim(),
              category: mappedCategory,
              itemType: mappedItemType,
              cuisineType: mappedCuisine,
              subCategory: formSubCategory || undefined,
              unit: formUnit,
              piecesOrPortion: formPortion.trim() || undefined,
              pricePaise: formManualPrice
                ? 0
                : Math.max(0, Math.round((Number(formBasePrice) || 0) * 100)),
              manualPriceOnBill: formManualPrice || Number(formBasePrice) === 0,
              isPriceEditable: true,
              searchKeywords: formKeywords.trim() || undefined,
              showOnBookingSite: formShowOnBookingPage,
              showOnBookingPage: formShowOnBookingPage,
              imageUrl: formImageUrl.trim() || undefined,
            };

        const res = await fetch("/api/dashboard/settings/menu", {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast(data.error ?? "Failed to save catalog item");
          return;
        }
        setToast(
          isEdit
            ? `Updated ${formName.trim()} in catalog.`
            : `Added ${formName.trim()} to catalog.`
        );
      }

      setDrawerOpen(false);
      router.refresh();
    } finally {
      setDrawerBusy(false);
    }
  }

  async function openSafeDeleteModal(target: DeleteTarget) {
    setDeleteTarget(target);
    setDeletePhrase("");
    setDeleteReason("");
    setDeleteError(null);
    setDeleteLinkedCount(0);
    setDeleteChecking(true);
    try {
      const endpoint =
        target.kind === "ROOM"
          ? `/api/dashboard/settings/rooms?checkLinkedId=${target.id}`
          : `/api/dashboard/settings/menu?checkLinkedId=${target.id}`;
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        setDeleteLinkedCount(Number(data.linkedCount ?? 0));
      }
    } finally {
      setDeleteChecking(false);
    }
  }

  async function executeSafeDelete(mode: "HARD_DELETE" | "ARCHIVE") {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const endpoint =
        deleteTarget.kind === "ROOM"
          ? "/api/dashboard/settings/rooms"
          : "/api/dashboard/settings/menu";
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: deleteTarget.id,
          confirmPhrase: deletePhrase,
          reason: deleteReason,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.linkedCount) {
          setDeleteLinkedCount(Number(data.linkedCount));
        }
        setDeleteError(data.error ?? "Action blocked");
        return;
      }
      setToast(
        mode === "ARCHIVE" || deleteLinkedCount > 0
          ? `Archived ${deleteTarget.name} (kept historical records intact).`
          : `Permanently deleted ${deleteTarget.name}.`
      );
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setDeleteBusy(false);
    }
  }

  const filteredRooms = useMemo(() => {
    if (activeTab !== "ALL" && activeTab !== "ROOM") return [];
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (!showInactive && !r.is_active) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.room_number.toLowerCase().includes(q) ||
        (r.item_code ?? "").toLowerCase().includes(q) ||
        (r.search_keywords ?? "").toLowerCase().includes(q)
      );
    });
  }, [rooms, activeTab, search, showInactive]);

  const filteredMenu = useMemo(() => {
    if (activeTab === "ROOM") return [];
    const q = search.trim().toLowerCase();
    return menuItems.filter((m) => {
      if (!showInactive && !m.is_available) return false;
      const cat = classifyMenuItem(m);
      if (activeTab !== "ALL" && cat !== activeTab) return false;
      if (!q) return true;
      return (
        m.name_en.toLowerCase().includes(q) ||
        (m.item_code ?? "").toLowerCase().includes(q) ||
        (m.search_keywords ?? "").toLowerCase().includes(q) ||
        (m.pieces_or_portion ?? "").toLowerCase().includes(q) ||
        (m.sub_category ?? "").toLowerCase().includes(q)
      );
    });
  }, [menuItems, activeTab, search, showInactive]);

  async function saveRoomInline(r: DashboardRoomItem) {
    const edit = roomEdits[r.id];
    if (!edit) return;
    const acPaise = Math.max(
      100,
      Math.round((Number(edit.acRupees) || 100) * 100)
    );
    const nonAcPaise = Math.max(
      100,
      Math.round((Number(edit.nonAcRupees) || 100) * 100)
    );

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
          defaultAcMode: edit.defaultAcMode,
          isActive: edit.isActive,
        }),
      });
      if (res.ok) {
        setRoomEdits((prev) => {
          const next = { ...prev };
          delete next[r.id];
          return next;
        });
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
    if (!edit) return;
    const pricePaise = Math.max(
      0,
      Math.round((Number(edit.priceRupees) || 0) * 100)
    );

    setSavingId(m.id);
    try {
      const res = await fetch("/api/dashboard/settings/menu", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menuItemId: m.id,
          pricePaise,
          isAvailable: edit.isAvailable,
        }),
      });
      if (res.ok) {
        setMenuEdits((prev) => {
          const next = { ...prev };
          delete next[m.id];
          return next;
        });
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
            Inline edit rates/status or use the Slide-Over Drawer for full Edit, Duplicate &amp; Safe Delete.
          </p>
        </div>
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSectionPrefsOpen((prev) => !prev)}
            aria-label="Catalog section settings"
            title="Catalog settings & SKU defaults"
            className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-100 dark:border-[#292524] dark:text-[#A8A29E] dark:hover:bg-[#292524]"
          >
            <Settings className="h-4 w-4" />
          </button>

          {sectionPrefsOpen && (
            <div className="absolute right-0 top-11 z-20 w-64 space-y-2 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xl dark:border-[#292524] dark:bg-[#1C1917]">
              <p className="text-[11px] font-bold uppercase text-stone-500">
                Catalog Preferences
              </p>
              <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-[#F5F5F4]">
                <input
                  type="checkbox"
                  checked={showInactive}
                  onChange={(e) => setShowInactive(e.target.checked)}
                />
                Show Inactive / Disabled Items
              </label>
              <div className="border-t border-stone-100 pt-2 text-[11px] text-stone-500 dark:border-[#292524]">
                <strong>Auto-SKU Prefixes:</strong>{" "}
                <code>RM-</code> Rooms, <code>FD-</code> Food, <code>BV-</code>{" "}
                Beverages, <code>AD-</code> Add-ons.
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              openCreateDrawer(
                activeTab === "ROOM"
                  ? "ROOM"
                  : activeTab === "BEVERAGE"
                    ? "BEVERAGE"
                    : activeTab === "ADDON"
                      ? "ADDON"
                      : "FOOD"
              )
            }
            className="rounded-lg bg-[#92400E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#B45309] dark:bg-[#F59E0B] dark:text-[#291300]"
          >
            + Add Room / Item
          </button>
        </div>
      </div>

      {toast && (
        <div className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {toast}
        </div>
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
              const origAc = String(Math.round(r.base_rate_paise / 100));
              const origNonAc = String(
                Math.round((r.non_ac_rate_paise ?? r.base_rate_paise) / 100)
              );
              const origMode = r.default_ac_mode ?? "AC";
              const origActive = r.is_active;

              const edit = roomEdits[r.id];
              const acVal = edit?.acRupees ?? origAc;
              const nonAcVal = edit?.nonAcRupees ?? origNonAc;
              const modeVal = edit?.defaultAcMode ?? origMode;
              const activeVal = edit?.isActive ?? origActive;
              const isDirty =
                Boolean(edit) &&
                (acVal !== origAc ||
                  nonAcVal !== origNonAc ||
                  modeVal !== origMode ||
                  activeVal !== origActive);

              return (
                <tr
                  key={r.id}
                  className="hover:bg-[#FAFAF9] dark:hover:bg-[#292524]/60"
                >
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#92400E] dark:text-[#F59E0B]">
                    {r.item_code || `RM-${r.room_number}`}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                      {r.name} (#{r.room_number})
                    </div>
                    <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                      {r.room_category} &middot; Max {r.max_adults} guests
                      {r.description ? ` · ${r.description}` : ""}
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
                    <div className="flex flex-wrap justify-end gap-1">
                      <button
                        type="button"
                        disabled={!isDirty || savingId === r.id}
                        onClick={() => void saveRoomInline(r)}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          isDirty
                            ? "bg-emerald-700 text-white hover:bg-emerald-800"
                            : "cursor-not-allowed bg-stone-100 text-stone-400 dark:bg-[#292524] dark:text-stone-600"
                        }`}
                      >
                        {savingId === r.id ? "..." : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openRoomDrawer(r, "EDIT")}
                        className="rounded-md bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openRoomDrawer(r, "DUPLICATE")}
                        className="rounded-md bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-900 hover:bg-sky-100"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void openSafeDeleteModal({
                            kind: "ROOM",
                            id: r.id,
                            name: r.name,
                            code: r.item_code || `RM-${r.room_number}`,
                          })
                        }
                        className="rounded-md bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {filteredMenu.map((m) => {
              const origPrice = String(Math.round(m.price_paise / 100));
              const origAvail = m.is_available;
              const edit = menuEdits[m.id];
              const priceVal = edit?.priceRupees ?? origPrice;
              const availVal = edit?.isAvailable ?? origAvail;
              const isDirty =
                Boolean(edit) &&
                (priceVal !== origPrice || availVal !== origAvail);
              const catLabel = classifyMenuItem(m);
              const diet = inferDietType(m);

              return (
                <tr
                  key={m.id}
                  className="hover:bg-[#FAFAF9] dark:hover:bg-[#292524]/60"
                >
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#57534E] dark:text-[#A8A29E]">
                    {m.item_code || "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5 font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                      <span
                        title={diet}
                        className={`inline-block h-2.5 w-2.5 rounded-full ${
                          diet === "NON_VEG"
                            ? "bg-red-600"
                            : diet === "BEVERAGE"
                              ? "bg-sky-500"
                              : "bg-emerald-600"
                        }`}
                      />
                      <span>{m.name_en}</span>
                    </div>
                    <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                      {m.sub_category ? `${m.sub_category} · ` : ""}
                      {m.search_keywords || ""}
                    </div>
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
                    <div className="flex flex-wrap justify-end gap-1">
                      <button
                        type="button"
                        disabled={!isDirty || savingId === m.id}
                        onClick={() => void saveMenuInline(m)}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          isDirty
                            ? "bg-emerald-700 text-white hover:bg-emerald-800"
                            : "cursor-not-allowed bg-stone-100 text-stone-400 dark:bg-[#292524] dark:text-stone-600"
                        }`}
                      >
                        {savingId === m.id ? "..." : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openMenuDrawer(m, "EDIT")}
                        className="rounded-md bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openMenuDrawer(m, "DUPLICATE")}
                        className="rounded-md bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-900 hover:bg-sky-100"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void openSafeDeleteModal({
                            kind: "MENU",
                            id: m.id,
                            name: m.name_en,
                            code: m.item_code || "ITEM",
                          })
                        }
                        className="rounded-md bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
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

      {/* Right-Side Slide-Over Drawer for Create / Edit / Duplicate */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-6 shadow-2xl dark:bg-[#1C1917]"
          >
            <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3 dark:border-[#292524]">
              <div>
                <h3 className="text-base font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                  {drawerMode === "EDIT"
                    ? "Edit Catalog Item"
                    : drawerMode === "DUPLICATE"
                      ? "Duplicate Catalog Item"
                      : "Add Room or Menu Item"}
                </h3>
                <p className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                  Smart auto-fill generates SKU &amp; keywords as you type.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleDrawerSubmit} className="mt-4 space-y-4">
              {drawerMode === "CREATE" && (
                <div className="flex flex-wrap gap-1.5">
                  {(["ROOM", "FOOD", "BEVERAGE", "ADDON"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => openCreateDrawer(cat)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        drawerCat === cat
                          ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                          : "border border-stone-300 bg-white text-stone-700 dark:border-[#292524] dark:bg-[#141210] dark:text-[#A8A29E]"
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
              )}

              {drawerCat === "ROOM" ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Room # *
                      <input
                        type="text"
                        required
                        value={formRoomNumber}
                        onChange={(e) => handleRoomNumberChange(e.target.value)}
                        placeholder="104"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Item Code (SKU)
                      <input
                        type="text"
                        value={formCode}
                        onChange={(e) => {
                          setManualCodeTouched(true);
                          setFormCode(e.target.value);
                        }}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                    Display Name *
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => {
                        setManualNameTouched(true);
                        setFormName(e.target.value);
                      }}
                      placeholder="Room 104"
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Room Category
                      <select
                        value={formRoomCat}
                        onChange={(e) =>
                          setFormRoomCat(
                            e.target.value as
                              | "Standard"
                              | "Deluxe"
                              | "Family"
                              | "Cottage"
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      >
                        <option value="Standard">Standard</option>
                        <option value="Deluxe">Deluxe</option>
                        <option value="Family">Family</option>
                        <option value="Cottage">Cottage</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Default AC Mode
                      <select
                        value={formDefaultAc}
                        onChange={(e) =>
                          setFormDefaultAc(e.target.value as "AC" | "NON_AC")
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      >
                        <option value="AC">AC</option>
                        <option value="NON_AC">Non-AC</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      AC Rate (₹)
                      <input
                        type="number"
                        min={1}
                        required
                        value={formAcRate}
                        onChange={(e) => setFormAcRate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Non-AC (₹)
                      <input
                        type="number"
                        min={1}
                        required
                        value={formNonAcRate}
                        onChange={(e) => setFormNonAcRate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Extra Guest (₹)
                      <input
                        type="number"
                        min={0}
                        value={formExtraGuestRate}
                        onChange={(e) => setFormExtraGuestRate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Bed Type
                      <select
                        value={formBedType}
                        onChange={(e) =>
                          setFormBedType(
                            e.target.value as
                              | "KING"
                              | "QUEEN"
                              | "TWIN"
                              | "EXTRA_MATTRESS"
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      >
                        <option value="KING">King</option>
                        <option value="QUEEN">Queen</option>
                        <option value="TWIN">Twin</option>
                        <option value="EXTRA_MATTRESS">Extra Mattress</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Max Guests
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={formMaxGuests}
                        onChange={(e) => setFormMaxGuests(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                    Bed / Room Note
                    <input
                      type="text"
                      value={formBedNote}
                      onChange={(e) => setFormBedNote(e.target.value)}
                      placeholder="e.g. 1 Double Bed + Sea Breeze"
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Base Capacity
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={formBaseCapacity}
                        onChange={(e) => setFormBaseCapacity(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Max Capacity
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={formMaxCapacity}
                        onChange={(e) => setFormMaxCapacity(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex items-center gap-2 pt-4 text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                      <input
                        type="checkbox"
                        checked={formExtraBedAllowed}
                        onChange={(e) => setFormExtraBedAllowed(e.target.checked)}
                        className="rounded"
                      />
                      Extra Bed Allowed
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Extra Bed Rate (₹)
                      <input
                        type="number"
                        min={0}
                        disabled={!formExtraBedAllowed}
                        value={formExtraBedRate}
                        onChange={(e) => setFormExtraBedRate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs disabled:opacity-50 dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <label className="col-span-2 text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Display Name *
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={(e) => handleDisplayNameChange(e.target.value)}
                        placeholder="e.g. Surmai Thali"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      SKU Code
                      <input
                        type="text"
                        value={formCode}
                        onChange={(e) => {
                          setManualCodeTouched(true);
                          setFormCode(e.target.value);
                        }}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Diet Type
                      <div className="mt-1 flex gap-1.5">
                        {(
                          [
                            ["VEG", "Veg", "bg-emerald-600"],
                            ["NON_VEG", "Non-Veg", "bg-red-600"],
                            ["BEVERAGE", "Bev", "bg-sky-500"],
                          ] as const
                        ).map(([key, label, dotClass]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setFormDietType(key)}
                            className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                              formDietType === key
                                ? "border-[#92400E] bg-amber-50 text-[#92400E]"
                                : "border-stone-300 text-stone-600"
                            }`}
                          >
                            <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Sub-Category
                      <select
                        value={formSubCategory}
                        onChange={(e) => setFormSubCategory(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      >
                        <option value="Breakfast">Breakfast</option>
                        <option value="Thali">Thali</option>
                        <option value="Starters">Starters</option>
                        <option value="Drinks">Drinks</option>
                        <option value="Sides">Sides</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Unit
                      <select
                        value={formUnit}
                        onChange={(e) =>
                          setFormUnit(
                            e.target.value as
                              | "PLATE"
                              | "THALI"
                              | "PIECE"
                              | "GLASS"
                              | "BOTTLE"
                              | "CUP"
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      >
                        <option value="PLATE">Plate</option>
                        <option value="THALI">Thali</option>
                        <option value="PIECE">Piece</option>
                        <option value="GLASS">Glass</option>
                        <option value="BOTTLE">Bottle</option>
                        <option value="CUP">Cup</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Portion / Size
                      <input
                        type="text"
                        value={formPortion}
                        onChange={(e) => setFormPortion(e.target.value)}
                        placeholder="Small Plate / 1L Bottle"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                      Base Price (₹)
                      <input
                        type="number"
                        min={0}
                        disabled={formManualPrice}
                        value={formManualPrice ? "0" : formBasePrice}
                        onChange={(e) => setFormBasePrice(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs disabled:opacity-50 dark:border-[#292524] dark:bg-[#141210]"
                      />
                    </label>
                    <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                      <input
                        type="checkbox"
                        checked={formManualPrice}
                        onChange={(e) => setFormManualPrice(e.target.checked)}
                        className="rounded"
                      />
                      Manual Price on Bill
                    </label>
                  </div>
                </div>
              )}

              <label className="block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Search Keywords
                <input
                  type="text"
                  value={formKeywords}
                  onChange={(e) => {
                    setManualKeywordsTouched(true);
                    setFormKeywords(e.target.value);
                  }}
                  placeholder="comma, separated, pos, lookup, tags"
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
                />
              </label>

              {/* Public Booking Visibility & Photo Upload */}
              <div className="space-y-2.5 rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] p-3 dark:border-[#292524] dark:bg-[#141210]">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                  <input
                    type="checkbox"
                    checked={formShowOnBookingPage}
                    onChange={(e) => setFormShowOnBookingPage(e.target.checked)}
                    className="rounded"
                  />
                  Show on Public Booking Page
                </label>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                    Photo URL or Upload Image
                  </span>
                  <input
                    type="text"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="https://... or choose an image file below"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs dark:border-[#292524] dark:bg-[#1C1917]"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setFormImageUrl(reader.result);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="block w-full text-[11px] text-stone-600 file:mr-2 file:rounded-md file:border-0 file:bg-amber-100 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-amber-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E7E5E4] pt-4 dark:border-[#292524]">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={drawerBusy}
                  className="rounded-lg bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {drawerBusy
                    ? "Saving..."
                    : drawerMode === "EDIT"
                      ? "Save Changes"
                      : "Create in Catalog"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Safe Delete / Archive Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#1C1917]"
          >
            <h3 className="text-base font-bold text-stone-900 dark:text-[#F5F5F4]">
              Remove {deleteTarget.code} — {deleteTarget.name}
            </h3>

            {deleteChecking ? (
              <p className="text-xs text-stone-500">
                Checking linked bookings &amp; bills...
              </p>
            ) : deleteLinkedCount > 0 ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <strong>Protected Record:</strong> Linked to{" "}
                <strong>{deleteLinkedCount}</strong> existing booking(s) or
                bill(s). Hard delete is blocked so past invoices stay intact. You
                can <strong>Mark Inactive / Archive</strong> instead.
              </div>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                No bookings or bills reference this item. You may permanently
                delete it or archive it.
              </div>
            )}

            <label className="block text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
              Type <code>DELETE</code> or the exact name (
              <strong>{deleteTarget.name}</strong>)
              <input
                type="text"
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                placeholder="DELETE"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
            </label>

            <label className="block text-xs font-medium text-stone-700 dark:text-[#A8A29E]">
              Reason (min 5 characters)
              <input
                type="text"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="e.g. Discontinued seasonal item"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs dark:border-[#292524] dark:bg-[#141210]"
              />
            </label>

            {deleteError && (
              <p className="text-xs font-semibold text-red-600">{deleteError}</p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy || deleteChecking}
                onClick={() => void executeSafeDelete("ARCHIVE")}
                className="rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
              >
                Mark Inactive / Archive
              </button>
              {deleteLinkedCount === 0 && (
                <button
                  type="button"
                  disabled={deleteBusy || deleteChecking}
                  onClick={() => void executeSafeDelete("HARD_DELETE")}
                  className="rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  Permanently Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
