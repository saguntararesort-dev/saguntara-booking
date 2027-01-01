"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Settings } from "lucide-react";
import { formatDateDDMMYYYY } from "@/lib/date";
import {
  buildUpiPaymentUri,
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
} from "@/lib/upi";
import { formatFormalWhatsAppBillMessage } from "@/lib/invoice-whatsapp";
import DateInputDDMMYYYY from "@/components/DateInputDDMMYYYY";
import { formatInr } from "@/services/pricing";
import {
  calculatePosFolioBalance,
  calculateSplitPaymentGrossUp,
  groupItemsByDay,
  rankTop24MenuItems,
  serializeCleanInvoice,
  type CleanCustomerInvoice,
  type InvoiceTemplateId,
  type RoomChargeLine,
} from "@/services/pos";
import InvoiceTemplates from "./InvoiceTemplates";
import UpiQrCode from "./UpiQrCode";
import SplitCheckoutModal from "./SplitCheckoutModal";
import {
  enqueueSyncMutation,
  getOfflineDb,
  type DraftBillItem,
  type OfflineBookingRecord,
  type OfflineMenuRecord,
} from "@/lib/offline/db";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

interface Props {
  bookingId: string;
  initialBooking: OfflineBookingRecord | null;
  initialItems: DraftBillItem[];
  initialMenu: OfflineMenuRecord[];
  gstEnabled?: boolean;
  gstin?: string | null;
  defaultCookingRatePaise?: number;
  upiId?: string;
  upiPayeeName?: string;
  isOwner?: boolean;
  roomLines?: RoomChargeLine[];
  initialInvoiceNumber?: string;
  initialTemplateId?: InvoiceTemplateId;
  initialEditedAt?: string;
  invoiceSharePath?: string | null;
}

export default function BookingPosClient({
  bookingId,
  initialBooking,
  initialItems,
  initialMenu,
  gstEnabled = false,
  gstin = null,
  defaultCookingRatePaise = 25000,
  upiId = DEFAULT_UPI_ID,
  upiPayeeName = DEFAULT_UPI_PAYEE_NAME,
  isOwner = false,
  roomLines = [],
  initialInvoiceNumber,
  initialTemplateId = "COASTAL_CLASSIC",
  initialEditedAt,
  invoiceSharePath = null,
}: Props) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const priceInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const isSavingRef = useRef(false);

  const [booking, setBooking] = useState<OfflineBookingRecord | null>(
    initialBooking
  );
  const [menu, setMenu] = useState<OfflineMenuRecord[]>(initialMenu);
  const [activeTab, setActiveTab] = useState<
    "ALL" | "FOOD" | "BEVERAGE" | "ROOMS"
  >("ALL");
  const [items, setItems] = useState<DraftBillItem[]>(initialItems);
  const [extraChargesRupees, setExtraChargesRupees] = useState<string>(
    String((initialBooking?.extra_charges_paise ?? 0) / 100)
  );
  const [discountRupees, setDiscountRupees] = useState<string>(
    String((initialBooking?.discount_paise ?? 0) / 100)
  );
  const [billStatus, setBillStatus] = useState<"DRAFT" | "FINALIZED">(
    initialBooking?.bill_status ?? "DRAFT"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<CleanCustomerInvoice | null>(null);
  const [printMode, setPrintMode] = useState<"A4" | "THERMAL_80MM">("A4");
  const [posSettingsOpen, setPosSettingsOpen] = useState(false);
  const [whatsAppGreeting, setWhatsAppGreeting] = useState("Namaste");
  const [cashPartRupees, setCashPartRupees] = useState("0");
  const [showStayEditor, setShowStayEditor] = useState(false);
  const [editCheckIn, setEditCheckIn] = useState(
    initialBooking?.check_in_date ?? ""
  );
  const [editCheckOut, setEditCheckOut] = useState(
    initialBooking?.check_out_date ?? ""
  );
  const [cookItemName, setCookItemName] = useState("Guest Fish Cooking");
  const [cookWeightKg, setCookWeightKg] = useState("1.5");
  const [cookRateRupees, setCookRateRupees] = useState(
    String(defaultCookingRatePaise / 100)
  );
  const [localRoomLines, setLocalRoomLines] = useState<RoomChargeLine[]>(roomLines);
  const [roomMode, setRoomMode] = useState<"AC" | "NON_AC">(() => {
    const active = roomLines.filter(
      (r) => r.status !== "CHECKED_OUT" && r.status !== "CANCELLED"
    );
    if (active.length > 0 && active.every((r) => r.selectedMode === "NON_AC")) {
      return "NON_AC";
    }
    return "AC";
  });
  const [selectedOrderDate, setSelectedOrderDate] = useState<string>(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (
      initialBooking &&
      today >= initialBooking.check_in_date &&
      today <= initialBooking.check_out_date
    ) {
      return today;
    }
    return initialBooking?.check_in_date ?? today;
  });
  const [templateId, setTemplateId] =
    useState<InvoiceTemplateId>(initialTemplateId);
  const [invoiceNumber] = useState<string>(
    initialInvoiceNumber ??
      (initialBooking?.booking_code
        ? initialBooking.booking_code.replace("SGT-", "INV-")
        : "INV-DRAFT")
  );
  const [editedAt, setEditedAt] = useState<string | undefined>(initialEditedAt);
  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [showUpiQr, setShowUpiQr] = useState(false);

  const activeRoomLines = useMemo(
    () =>
      localRoomLines.filter(
        (r) => r.status !== "CHECKED_OUT" && r.status !== "CANCELLED"
      ),
    [localRoomLines]
  );

  async function handleToggleRoomMode(nextMode: "AC" | "NON_AC") {
    if (!online || billStatus === "FINALIZED") return;
    setBusy(true);
    try {
      const res = await fetch(`/api/dashboard/bookings/${bookingId}/bill`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TOGGLE_ROOM_MODE", mode: nextMode }),
      });
      const data = await res.json();
      if (res.ok) {
        setRoomMode(nextMode);
        if (Array.isArray(data.roomLines)) {
          setLocalRoomLines(data.roomLines);
        }
        setBooking((prev) =>
          prev
            ? {
                ...prev,
                room_total_paise: data.roomTotalPaise,
                final_balance_paise: data.finalBalancePaise,
              }
            : prev
        );
        setStatusMsg(
          `All rooms switched to ${nextMode === "AC" ? "AC" : "Non-AC"} rate (${formatInr(data.roomTotalPaise)}).`
        );
        router.refresh();
      } else {
        setStatusMsg(data.error ?? "Could not switch AC/Non-AC mode.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckoutRoom() {
    setBusy(true);
    try {
      const res = await fetch(`/api/dashboard/bookings/${bookingId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CHECK_OUT" }),
      });
      const data = await res.json();
      if (res.ok) {
        setBooking((prev) => (prev ? { ...prev, status: data.status } : prev));
        setStatusMsg("Guest checked out & room freed on calendar.");
        router.refresh();
      } else {
        setStatusMsg(data.error ?? "Failed to check out.");
      }
    } finally {
      setBusy(false);
    }
  }

  // Track online/offline & hydrate from IndexedDB if offline or draft is newer
  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    async function syncLocalCache() {
      try {
        const db = getOfflineDb();
        if (initialBooking) {
          await db.bookings.put(initialBooking);
        } else {
          const cachedBooking = await db.bookings.get(bookingId);
          if (cachedBooking) {
            setBooking(cachedBooking);
            setExtraChargesRupees(
              String(cachedBooking.extra_charges_paise / 100)
            );
            setDiscountRupees(String(cachedBooking.discount_paise / 100));
            setBillStatus(cachedBooking.bill_status);
          }
        }

        if (initialMenu.length > 0) {
          await db.food_menu.bulkPut(initialMenu);
        } else {
          const cachedMenu = await db.food_menu.toArray();
          if (cachedMenu.length > 0) setMenu(cachedMenu);
        }

        const cachedDraft = await db.draft_bills.get(bookingId);
        const cloudUpdatedAt = initialBooking?.updated_at ?? "";
        const localIsNewer =
          Boolean(cachedDraft) &&
          (!initialBooking ||
            (cachedDraft!.updatedAt ?? "") > cloudUpdatedAt);

        if (cachedDraft && localIsNewer && (cachedDraft.items.length > 0 || !initialBooking)) {
          setItems(cachedDraft.items);
          setExtraChargesRupees(String(cachedDraft.extraChargesPaise / 100));
          setDiscountRupees(String(cachedDraft.discountPaise / 100));
          setBillStatus(cachedDraft.billStatus);
        } else if (initialBooking) {
          await db.draft_bills.put({
            bookingId,
            items: initialItems,
            extraChargesPaise: initialBooking.extra_charges_paise,
            discountPaise: initialBooking.discount_paise,
            billStatus: initialBooking.bill_status,
            updatedAt: cloudUpdatedAt || new Date().toISOString(),
          });
        }
      } catch {
        // IndexedDB optional fallback
      }
    }

    void syncLocalCache();

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [bookingId, initialBooking, initialItems, initialMenu]);

  const extraChargesPaise = Math.max(
    0,
    Math.round((Number(extraChargesRupees) || 0) * 100)
  );
  const discountPaise = Math.max(
    0,
    Math.round((Number(discountRupees) || 0) * 100)
  );

  const folio = useMemo(
    () =>
      calculatePosFolioBalance({
        roomTotalPaise: booking?.room_total_paise ?? 0,
        items,
        extraChargesPaise,
        discountPaise,
        advancePaidPaise: booking?.advance_paid_paise ?? 0,
        gstEnabled,
      }),
    [booking, items, extraChargesPaise, discountPaise, gstEnabled]
  );

  const cashPartPaise = Math.max(
    0,
    Math.round((Number(cashPartRupees) || 0) * 100)
  );
  const splitPreview = useMemo(
    () =>
      calculateSplitPaymentGrossUp({
        baseBalanceDuePaise: folio.baseBalanceDuePaise,
        cashPartPaise,
      }),
    [folio.baseBalanceDuePaise, cashPartPaise]
  );

  const displayedGridItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tabFiltered = menu.filter((m) => {
      if (m.is_available === false) return false;
      if (activeTab === "FOOD") return m.item_type !== "RETAIL";
      if (activeTab === "BEVERAGE") {
        return (
          m.item_type === "RETAIL" ||
          (m.item_code ?? "").startsWith("BV-") ||
          (m.search_keywords ?? "").toLowerCase().includes("drink")
        );
      }
      if (activeTab === "ROOMS") {
        return (m.item_code ?? "").startsWith("RM-");
      }
      return true;
    });

    if (!q) {
      return activeTab === "ALL" ? rankTop24MenuItems(tabFiltered) : tabFiltered;
    }
    return tabFiltered.filter(
      (m) =>
        m.name_en.toLowerCase().includes(q) ||
        m.name_mr.toLowerCase().includes(q) ||
        m.name_hi.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.item_code ?? "").toLowerCase().includes(q) ||
        (m.barcode ?? "").toLowerCase().includes(q) ||
        (m.search_keywords ?? "").toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
    );
  }, [activeTab, menu, searchQuery]);

  const addMenuItemToBill = useCallback((item: OfflineMenuRecord) => {
    setStatusMsg(null);
    let targetFocusIdx = -1;
    setItems((prev) => {
      const idx = prev.findIndex(
        (p) =>
          p.menuItemId === item.id &&
          (p.orderDate ?? selectedOrderDate) === selectedOrderDate
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        targetFocusIdx = idx;
        return next;
      }
      targetFocusIdx = prev.length;
      return [
        ...prev,
        {
          menuItemId: item.id,
          itemName: item.name_en,
          quantity: 1,
          unitPricePaise: item.price_paise,
          orderDate: selectedOrderDate,
        },
      ];
    });

    // Auto-focus unit price input when adding 0-price items like BV-CD-01 (Cold Drink)
    if (item.price_paise === 0) {
      setTimeout(() => {
        const el = priceInputRefs.current[targetFocusIdx];
        if (el) {
          el.focus();
          el.select();
        }
      }, 30);
    }
  }, [selectedOrderDate]);

  function addCookingServiceToBill() {
    const weight = Number(cookWeightKg);
    const ratePaise = Math.max(0, Math.round((Number(cookRateRupees) || 0) * 100));
    if (!cookItemName.trim() || !Number.isFinite(weight) || weight <= 0) {
      setStatusMsg("Enter a valid dish name and weight in kg (e.g., 1.5).");
      return;
    }
    setStatusMsg(null);
    setItems((prev) => [
      ...prev,
      {
        menuItemId: null,
        itemName: cookItemName.trim(),
        quantity: 1,
        unitPricePaise: ratePaise,
        weightKg: Number(weight.toFixed(3)),
        isCookingService: true,
        orderDate: selectedOrderDate,
      },
    ]);
  }

  function updateItemQty(index: number, delta: number) {
    setItems((prev) => {
      const next = [...prev];
      const updatedQty = next[index].quantity + delta;
      if (updatedQty <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = { ...next[index], quantity: updatedQty };
      }
      return next;
    });
  }

  function updateItemPriceRupees(index: number, rupeesStr: string) {
    const paise = Math.max(0, Math.round((Number(rupeesStr) || 0) * 100));
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], unitPricePaise: paise };
      return next;
    });
  }

  const persistDraftLocally = useCallback(
    async (status: "DRAFT" | "FINALIZED") => {
      try {
        const db = getOfflineDb();
        await db.draft_bills.put({
          bookingId,
          items,
          extraChargesPaise,
          discountPaise,
          billStatus: status,
          updatedAt: new Date().toISOString(),
        });
        if (booking) {
          await db.bookings.put({
            ...booking,
            food_total_paise: folio.foodTotalPaise,
            extra_charges_paise: extraChargesPaise,
            discount_paise: discountPaise,
            final_balance_paise:
              status === "FINALIZED" ? 0 : folio.baseBalanceDuePaise,
            bill_status: status,
            updated_at: new Date().toISOString(),
          });
        }
      } catch {
        // Ignore IndexedDB error
      }
    },
    [
      booking,
      bookingId,
      discountPaise,
      extraChargesPaise,
      folio.baseBalanceDuePaise,
      folio.foodTotalPaise,
      items,
    ]
  );

  // Auto-Draft Saving on every item / charge change (debounced 250ms for zero UI lag)
  useEffect(() => {
    if (!booking || billStatus !== "DRAFT") return;
    const timer = window.setTimeout(() => {
      void persistDraftLocally("DRAFT");
    }, 250);
    return () => window.clearTimeout(timer);
  }, [booking, billStatus, persistDraftLocally]);

  const handleSaveDraft = useCallback(
    async (redirectToOperations = false) => {
      if (!booking || isSavingRef.current) return;
      isSavingRef.current = true;
      setBusy(true);
      setStatusMsg(null);
      const idempotencyKey = `draft-${bookingId}-${Date.now()}`;

      try {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const db = getOfflineDb();
          await Promise.all([
            persistDraftLocally("DRAFT"),
            enqueueSyncMutation(db, {
              idempotencyKey,
              action: "SAVE_DRAFT",
              payload: { bookingId, items, extraChargesPaise, discountPaise },
            }),
          ]);
          window.dispatchEvent(new Event("saguntara-sync-updated"));
          setStatusMsg(
            "Offline: Draft saved locally and queued for Sync Cloud."
          );
          if (redirectToOperations) router.push("/dashboard");
        } else {
          const [, res] = await Promise.all([
            persistDraftLocally("DRAFT"),
            fetch(`/api/dashboard/bookings/${bookingId}/bill`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                items,
                extraChargesPaise,
                discountPaise,
                idempotencyKey,
              }),
            }),
          ]);
          const data = await res.json();
          if (!res.ok) {
            setStatusMsg(data.error ?? "Failed to save draft");
          } else {
            setBillStatus("DRAFT");
            setStatusMsg("Draft bill saved! Ready for next day's orders.");
            if (redirectToOperations) router.push("/dashboard");
          }
        }
      } finally {
        isSavingRef.current = false;
        setBusy(false);
      }
    },
    [
      booking,
      bookingId,
      discountPaise,
      extraChargesPaise,
      items,
      persistDraftLocally,
      router,
    ]
  );

  const handleFinalizeCashAndPrint = useCallback(async () => {
    if (!booking) return;
    setBusy(true);
    setStatusMsg(null);
    const idempotencyKey = `cash-${bookingId}-${Date.now()}`;

    const localInvoice = serializeCleanInvoice({
      invoiceNumber,
      templateId,
      editedAt: new Date().toISOString(),
      bookingCode: booking.booking_code,
      guestName: booking.guest_name,
      roomLabel: `Room ${booking.room_number} (${booking.room_name})`,
      checkInDate: booking.check_in_date,
      checkOutDate: booking.check_out_date,
      billStatus: "FINALIZED",
      gstEnabled,
      gstin,
      roomTotalPaise: booking.room_total_paise,
      extraChargesPaise,
      discountPaise,
      advancePaidPaise: booking.advance_paid_paise,
      roomLines: localRoomLines,
      upiId,
      upiPayeeName,
      items: items.map((it) => ({
        ...it,
        unit: it.isCookingService
          ? "KG"
          : menu.find((m) => m.id === it.menuItemId)?.unit,
      })),
    });

    await persistDraftLocally("FINALIZED");

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const db = getOfflineDb();
        await enqueueSyncMutation(db, {
          idempotencyKey,
          action: "FINALIZE_CASH_BILL",
          payload: { bookingId, items, extraChargesPaise, discountPaise },
        });
        window.dispatchEvent(new Event("saguntara-sync-updated"));
        setBillStatus("FINALIZED");
        setInvoice(localInvoice);
        setStatusMsg(
          "Offline: Cash bill finalized locally (queued for Sync Cloud)."
        );
      } else {
        const res = await fetch(`/api/dashboard/bookings/${bookingId}/bill`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "FINALIZE_CASH",
            items,
            extraChargesPaise,
            discountPaise,
            idempotencyKey,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setStatusMsg(data.error ?? "Failed to finalize cash bill");
        } else {
          setBillStatus("FINALIZED");
          setInvoice(data.invoice ?? localInvoice);
          setStatusMsg("Cash payment recorded & bill finalized!");
          router.refresh();
        }
      }
    } finally {
      setBusy(false);
    }
  }, [
    booking,
    bookingId,
    discountPaise,
    extraChargesPaise,
    gstEnabled,
    gstin,
    invoiceNumber,
    items,
    menu,
    persistDraftLocally,
    localRoomLines,
    router,
    templateId,
    upiId,
    upiPayeeName,
  ]);

  const handleExtendStay = useCallback(async () => {
    if (!booking || !editCheckIn || !editCheckOut) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/dashboard/bookings/${bookingId}/bill`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EXTEND_STAY",
          checkInDate: editCheckIn,
          checkOutDate: editCheckOut,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error ?? "Failed to update stay dates");
      } else {
        setBooking({
          ...booking,
          check_in_date: data.checkInDate,
          check_out_date: data.checkOutDate,
          room_total_paise: data.roomTotalPaise,
          final_balance_paise: data.finalBalancePaise,
        });
        setShowStayEditor(false);
        setStatusMsg("Stay dates & room charges updated!");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }, [booking, bookingId, editCheckIn, editCheckOut, router]);

  const handleUnlockBill = useCallback(async () => {
    const reason = window.prompt(
      "Owner Unlock: Enter mandatory reason (min 5 chars) to unlock this finalized bill:"
    );
    if (!reason || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/dashboard/bookings/${bookingId}/bill`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UNLOCK_BILL",
          reason: reason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error ?? "Failed to unlock bill");
      } else {
        setBillStatus("DRAFT");
        setStatusMsg("Bill unlocked for editing (logged to Audit Trail).");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }, [bookingId, router]);

  const handleRazorpayCheckout = useCallback(async () => {
    if (!booking || !online) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/dashboard/bookings/${bookingId}/bill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_RAZORPAY_ORDER",
          items,
          extraChargesPaise,
          discountPaise,
          cashPartPaise,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error ?? "Failed to create Razorpay checkout");
        return;
      }

      if (typeof window.Razorpay === "function") {
        const rzp = new window.Razorpay({
          key: data.razorpayKeyId,
          amount: data.grossAmountPaise,
          currency: "INR",
          name: "Saguntara Homestay",
          description: `Balance Folio ${booking.booking_code}`,
          order_id: data.orderId,
          handler: () => {
            setStatusMsg(
              "Razorpay payment completed! Webhook will finalize the folio."
            );
            router.refresh();
          },
        });
        rzp.open();
      } else {
        setStatusMsg(
          `Razorpay Order ${data.orderId} created for ${formatInr(data.grossAmountPaise)} (includes 2.36% fee).`
        );
      }
    } finally {
      setBusy(false);
    }
  }, [
    booking,
    bookingId,
    cashPartPaise,
    discountPaise,
    extraChargesPaise,
    items,
    online,
    router,
  ]);

  const handleSendWhatsAppBill = useCallback(() => {
    if (!booking) return;
    const cleanPhone = booking.guest_phone.replace(/[^0-9]/g, "");
    const phoneWithCountry =
      cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    const roomSummary =
      activeRoomLines.length > 0
        ? activeRoomLines
            .map((r) => `Room ${r.roomNumber} (${r.roomName})`)
            .join(", ")
        : `Room ${booking.room_number} (${booking.room_name})`;

    const pdfInvoiceUrl =
      invoiceSharePath && typeof window !== "undefined"
        ? `${window.location.origin}${invoiceSharePath}`
        : null;

    const msg = formatFormalWhatsAppBillMessage({
      greeting: whatsAppGreeting,
      guestName: booking.guest_name,
      bookingCode: booking.booking_code,
      invoiceNumber,
      roomSummary,
      checkInDate: booking.check_in_date,
      checkOutDate: booking.check_out_date,
      roomTotalPaise: folio.roomTotalPaise,
      foodAndExtrasPaise: folio.foodTotalPaise + folio.extraChargesPaise,
      discountPaise: folio.discountPaise,
      gstPaise: folio.cgstPaise + folio.sgstPaise,
      advancePaidPaise: folio.advancePaidPaise,
      balanceDuePaise: folio.baseBalanceDuePaise,
      upiId,
      upiPayeeName,
      pdfInvoiceUrl,
    });

    window.open(
      `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }, [
    activeRoomLines,
    booking,
    folio.advancePaidPaise,
    folio.baseBalanceDuePaise,
    folio.cgstPaise,
    folio.discountPaise,
    folio.extraChargesPaise,
    folio.foodTotalPaise,
    folio.roomTotalPaise,
    folio.sgstPaise,
    invoiceNumber,
    invoiceSharePath,
    upiId,
    upiPayeeName,
    whatsAppGreeting,
  ]);

  // Keyboard hotkeys: F2/Search, Enter/Add top item, F4/Edit last price, F7/Save Draft, F8/Cash & Print, F9/WhatsApp, Esc/Clear
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isSearchFocused = target === searchRef.current;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT");

      if (e.key === "F2" || (e.key === "/" && !isTyping)) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Enter" && isSearchFocused && displayedGridItems[0]) {
        e.preventDefault();
        addMenuItemToBill(displayedGridItems[0]);
      } else if (e.key === "F4") {
        e.preventDefault();
        const lastIdx = items.length - 1;
        if (lastIdx >= 0 && priceInputRefs.current[lastIdx]) {
          priceInputRefs.current[lastIdx]?.focus();
          priceInputRefs.current[lastIdx]?.select();
        }
      } else if (
        e.key === "F7" ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s")
      ) {
        e.preventDefault();
        void handleSaveDraft();
      } else if (e.key === "F8") {
        e.preventDefault();
        void handleFinalizeCashAndPrint();
      } else if (e.key === "F9") {
        e.preventDefault();
        handleSendWhatsAppBill();
      } else if (e.key === "Escape") {
        setSearchQuery("");
        setInvoice(null);
        setShowStayEditor(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    addMenuItemToBill,
    displayedGridItems,
    handleFinalizeCashAndPrint,
    handleSaveDraft,
    handleSendWhatsAppBill,
    items.length,
  ]);

  if (!booking) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <p className="text-sm text-stone-600">
          Booking not found in cloud or offline cache.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-block rounded-lg bg-amber-800 px-4 py-2 text-xs font-bold text-white"
        >
          Back to Operations &amp; Walk-Ins
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            prefetch
            className="text-xs font-semibold text-amber-800 hover:underline dark:text-[#F59E0B]"
          >
            &larr; Back to Operations
          </Link>
          {billStatus === "DRAFT" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveDraft(true)}
              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-[#92400E] dark:bg-[#292524] dark:text-[#F59E0B]"
            >
              Save Draft &amp; Back
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-md bg-stone-100 px-2 py-1 font-mono text-[11px] font-semibold text-stone-600 dark:bg-[#292524] dark:text-[#A8A29E]">
            {printMode === "THERMAL_80MM" ? "80mm Thermal" : "A4 PDF"}
          </span>
          <button
            type="button"
            onClick={() => setPosSettingsOpen((prev) => !prev)}
            aria-label="POS billing settings"
            title="Print format, WhatsApp template & shortcuts"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#F5F5F4]"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>POS Settings</span>
          </button>
        </div>

        {posSettingsOpen && (
          <div className="absolute right-0 top-9 z-30 w-80 space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl dark:border-[#292524] dark:bg-[#1C1917]">
            <div>
              <p className="text-[11px] font-bold uppercase text-stone-500">
                Print Format
              </p>
              <div className="mt-1.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrintMode("A4")}
                  className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    printMode === "A4"
                      ? "bg-[#92400E] text-white"
                      : "bg-stone-100 text-stone-700"
                  }`}
                >
                  A4 PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintMode("THERMAL_80MM")}
                  className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    printMode === "THERMAL_80MM"
                      ? "bg-[#92400E] text-white"
                      : "bg-stone-100 text-stone-700"
                  }`}
                >
                  80mm Thermal
                </button>
              </div>
            </div>

            <label className="block text-[11px] font-bold uppercase text-stone-500">
              WhatsApp Greeting Prefix
              <input
                type="text"
                value={whatsAppGreeting}
                onChange={(e) => setWhatsAppGreeting(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-normal text-stone-900 dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
              />
            </label>

            <div className="border-t border-stone-100 pt-2 dark:border-[#292524]">
              <p className="text-[11px] font-bold uppercase text-stone-500">
                Keyboard Shortcuts
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-1 font-mono text-[11px] text-stone-600 dark:text-[#A8A29E]">
                <span>[F2] Search</span>
                <span>[Enter] Add Item</span>
                <span>[F4] Edit Price</span>
                <span>[F7] Hold/Save</span>
                <span>[F8] Cash &amp; Print</span>
                <span>[F9] WhatsApp</span>
                <span>[Esc] Clear/Close</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print:hidden">
        {/* Left / Main Panel: Search + Top-24 Fast-Tap Counter Grid */}
        <div className="space-y-4 lg:col-span-7">
          <div className="relative">
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search food, fish thali, retail drinks by name (EN/MR), short code, or category... [F2 / /]"
              className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 pr-16 text-sm shadow-xs"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-stone-600">
              F2
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["ALL", "All"],
                  ["FOOD", "Food"],
                  ["BEVERAGE", "Beverage"],
                  ["ROOMS", "Rooms"],
                ] as const
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    activeTab === tabKey
                      ? "bg-amber-800 text-white"
                      : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                  }`}
                >
                  {tabLabel}
                </button>
              ))}
            </div>
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-xs font-semibold text-stone-500 hover:underline"
              >
                Clear search
              </button>
            )}
          </div>

          {/* Per-Kg Cooking Service (Guest-Brought Fish / Meat) */}
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Per-Kg Cooking Service (Guest-Brought Items)
              </h3>
              <span className="font-mono text-xs font-bold text-amber-900">
                {formatInr(
                  Math.round(
                    Math.max(0, Number(cookWeightKg) || 0) *
                      Math.max(0, Number(cookRateRupees) || 0) *
                      100
                  )
                )}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <input
                type="text"
                placeholder="e.g. Guest Surmai Cooking"
                value={cookItemName}
                onChange={(e) => setCookItemName(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
              />
              <input
                type="number"
                step="0.05"
                min="0.05"
                placeholder="Weight (kg)"
                value={cookWeightKg}
                onChange={(e) => setCookWeightKg(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
              <input
                type="number"
                min="0"
                placeholder="Rate/kg (₹)"
                value={cookRateRupees}
                onChange={(e) => setCookRateRupees(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <button
              type="button"
              onClick={addCookingServiceToBill}
              className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900"
            >
              + Add Cooking Charge ({cookWeightKg || 0} kg)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {displayedGridItems.map((item) => {
              const isRetail = item.item_type === "RETAIL";
              const isOut = isRetail && item.current_stock <= 0;
              const isLow =
                isRetail &&
                item.current_stock > 0 &&
                item.current_stock <= item.low_stock_limit;
              const initials = item.name_en
                .split(" ")
                .slice(0, 2)
                .map((w) => w[0])
                .join("")
                .toUpperCase();

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addMenuItemToBill(item)}
                  className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-3 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md active:scale-95"
                >
                  <div className="flex items-start gap-2.5">
                    {item.image_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.image_url}
                        alt={item.name_en}
                        className="h-10 w-10 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-xs font-bold text-amber-900">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-xs font-bold text-stone-900">
                        {item.name_en}
                      </p>
                      <p className="truncate text-[10px] text-stone-500">
                        {item.category.replace("_", " ")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-1">
                    <span className="font-mono text-sm font-extrabold text-emerald-700">
                      {formatInr(item.price_paise)}
                      <span className="text-[10px] font-normal text-stone-500">
                        /{item.unit.toLowerCase()}
                      </span>
                    </span>

                    {isRetail && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isOut
                            ? "bg-red-100 text-red-800"
                            : isLow
                              ? "bg-amber-100 text-amber-900"
                              : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {isOut
                          ? "Out"
                          : isLow
                            ? `Low: ${item.current_stock}`
                            : `${item.current_stock} ${item.unit.toLowerCase()}`}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Guest Folio & Settlement */}
        <aside className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-5">
          {/* Booking Header */}
          <div className="space-y-2 border-b border-stone-200 pb-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-semibold text-amber-800">
                  {booking.booking_code}
                </span>
                <h1 className="text-lg font-bold text-stone-900">
                  {booking.guest_name}
                </h1>
                <p className="text-xs text-stone-500">
                  Room {booking.room_number} ({booking.room_name}) &middot;{" "}
                  {formatDateDDMMYYYY(booking.check_in_date)} &rarr;{" "}
                  {formatDateDDMMYYYY(booking.check_out_date)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    billStatus === "FINALIZED"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {billStatus}
                </span>
                {billStatus === "DRAFT" ? (
                  <div className="flex flex-col items-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => setShowStayEditor((v) => !v)}
                      className="text-[11px] font-semibold text-amber-800 hover:underline"
                    >
                      Edit Stay Dates
                    </button>
                    {activeRoomLines.length >= 2 && online && (
                      <button
                        type="button"
                        onClick={() => setSplitModalOpen(true)}
                        className="text-[11px] font-semibold text-sky-700 hover:underline"
                      >
                        Split / Early Checkout
                      </button>
                    )}
                  </div>
                ) : (
                  isOwner && (
                    <button
                      type="button"
                      onClick={() => void handleUnlockBill()}
                      className="text-[11px] font-semibold text-red-700 hover:underline"
                    >
                      Owner Unlock Bill
                    </button>
                  )
                )}
              </div>
            </div>

            {showStayEditor && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-2.5 text-xs">
                <DateInputDDMMYYYY
                  ariaLabel="Edit check-in date"
                  value={editCheckIn}
                  onChange={(val) => setEditCheckIn(val)}
                  className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                />
                <DateInputDDMMYYYY
                  ariaLabel="Edit check-out date"
                  value={editCheckOut}
                  onChange={(val) => setEditCheckOut(val)}
                  className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExtendStay()}
                  className="col-span-2 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Recalculate Room &amp; Save Dates
                </button>
              </div>
            )}
          </div>

          {/* Room Charges + Extra + Discount */}
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="font-medium text-stone-700">Room Charges</span>
                {billStatus === "DRAFT" && online && (
                  <div className="inline-flex rounded-md border border-stone-200 bg-white p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleRoomMode("AC")}
                      className={`rounded px-1.5 py-0.5 ${
                        roomMode === "AC"
                          ? "bg-sky-700 text-white"
                          : "text-stone-600"
                      }`}
                    >
                      AC
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleRoomMode("NON_AC")}
                      className={`rounded px-1.5 py-0.5 ${
                        roomMode === "NON_AC"
                          ? "bg-emerald-700 text-white"
                          : "text-stone-600"
                      }`}
                    >
                      Non-AC
                    </button>
                  </div>
                )}
              </div>
              <span className="font-mono font-bold text-stone-900">
                {formatInr(folio.roomTotalPaise)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-stone-600">
                Extra Charges (INR)
                <input
                  type="number"
                  min={0}
                  value={extraChargesRupees}
                  onChange={(e) => setExtraChargesRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="text-xs font-medium text-stone-600">
                Discount (INR)
                <input
                  type="number"
                  min={0}
                  value={discountRupees}
                  onChange={(e) => setDiscountRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
                />
              </label>
            </div>
          </div>

          {/* Food & Retail Items List (Day-Wise Grouped) */}
          <div className="space-y-2.5 border-t border-stone-200 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600">
                Day-Wise Food &amp; Extras ({items.length})
              </h3>
              <span className="font-mono text-xs font-bold text-stone-800">
                {formatInr(folio.foodTotalPaise)}
              </span>
            </div>

            {/* Active Billing Date Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-xs">
              <span className="font-semibold text-amber-950">
                Adding for Date:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {booking &&
                  [0, 1, 2].map((offset) => {
                    const [y, m, d] = booking.check_in_date
                      .split("-")
                      .map(Number);
                    const iso = new Date(Date.UTC(y, m - 1, d + offset))
                      .toISOString()
                      .slice(0, 10);
                    return (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setSelectedOrderDate(iso)}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          selectedOrderDate === iso
                            ? "bg-amber-800 text-white"
                            : "bg-white text-stone-700"
                        }`}
                      >
                        Day {offset + 1}
                      </button>
                    );
                  })}
                <div className="w-32">
                  <DateInputDDMMYYYY
                    ariaLabel="Order date"
                    value={selectedOrderDate}
                    onChange={(val) => {
                      if (
                        booking &&
                        (val < booking.check_in_date || val > booking.check_out_date)
                      ) {
                        setStatusMsg(
                          `Order date must be within stay (${booking.check_in_date} to ${booking.check_out_date}).`
                        );
                        return;
                      }
                      setStatusMsg(null);
                      setSelectedOrderDate(val);
                    }}
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px]"
                  />
                </div>
              </div>
            </div>

            {items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-xs text-stone-500">
                Tap any item on the left to add it to {formatDateDDMMYYYY(selectedOrderDate)}.
              </p>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {groupItemsByDay(
                  items.map((it) => ({
                    name: it.itemName,
                    quantity: it.quantity,
                    unitPricePaise: it.unitPricePaise,
                    lineTotalPaise:
                      it.isCookingService && it.weightKg && it.weightKg > 0
                        ? Math.round(it.weightKg * it.unitPricePaise)
                        : it.quantity * it.unitPricePaise,
                    orderDate: it.orderDate ?? booking.check_in_date,
                  })),
                  booking.check_in_date
                ).map((grp) => (
                  <div
                    key={grp.dateIso}
                    className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50/70 p-2"
                  >
                    <div className="flex items-center justify-between border-b border-stone-200 pb-1 text-[11px] font-bold text-stone-700">
                      <span>
                        {grp.dayLabel} ({formatDateDDMMYYYY(grp.dateIso)})
                      </span>
                      <span className="font-mono text-amber-900">
                        {formatInr(grp.dailySubtotalPaise)}
                      </span>
                    </div>
                    {items.map((item, idx) => {
                      const itemDate = (
                        item.orderDate ?? booking.check_in_date
                      ).slice(0, 10);
                      if (itemDate !== grp.dateIso) return null;
                      return (
                        <div
                          key={`${item.menuItemId ?? item.itemName}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white p-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-stone-900">
                              {item.itemName}
                              {item.isCookingService && item.weightKg
                                ? ` (${item.weightKg} kg)`
                                : ""}
                            </p>
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="text-[10px] text-stone-500">
                                {item.isCookingService ? "₹/kg" : "₹"}
                              </span>
                              <input
                                ref={(el) => {
                                  priceInputRefs.current[idx] = el;
                                }}
                                type="number"
                                min={0}
                                aria-label={`Unit price for ${item.itemName}`}
                                value={Math.round(item.unitPricePaise / 100)}
                                onChange={(e) =>
                                  updateItemPriceRupees(idx, e.target.value)
                                }
                                className="w-16 rounded border border-stone-300 px-1.5 py-0.5 font-mono text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateItemQty(idx, -1)}
                              className="h-6 w-6 rounded border border-stone-300 bg-white font-bold text-stone-700"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-mono font-bold">
                              {item.isCookingService && item.weightKg
                                ? `${item.weightKg}k`
                                : item.quantity}
                            </span>
                            {!item.isCookingService && (
                              <button
                                type="button"
                                onClick={() => updateItemQty(idx, 1)}
                                className="h-6 w-6 rounded border border-stone-300 bg-white font-bold text-stone-700"
                              >
                                +
                              </button>
                            )}
                          </div>

                          <span className="w-16 text-right font-mono font-bold text-stone-900">
                            {formatInr(
                              item.isCookingService && item.weightKg
                                ? Math.round(item.weightKg * item.unitPricePaise)
                                : item.quantity * item.unitPricePaise
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Totals & Advance Deduction */}
          <div className="space-y-1.5 border-t border-stone-200 pt-3 text-sm">
            <div className="flex justify-between text-xs text-stone-600">
              <span>Gross Subtotal (Room + Food + Extra)</span>
              <span className="font-mono">
                {formatInr(folio.grossSubtotalPaise)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-emerald-700">
              <span>Less Advance Paid</span>
              <span className="font-mono">
                - {formatInr(folio.advancePaidPaise)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-stone-200 pt-2">
              <span className="font-bold text-stone-900">Base Balance Due</span>
              <span className="font-mono text-2xl font-extrabold text-emerald-700">
                {formatInr(folio.baseBalanceDuePaise)}
              </span>
            </div>
          </div>

          {/* Online 2.36% Gross-up & Split Payment Breakdown */}
          {folio.baseBalanceDuePaise > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  Split Payment — Cash Part (INR):
                </span>
                <input
                  type="number"
                  min={0}
                  value={cashPartRupees}
                  onChange={(e) => setCashPartRupees(e.target.value)}
                  className="w-24 rounded border border-amber-300 bg-white px-2 py-1 text-right font-mono text-xs"
                />
              </div>
              <div className="flex justify-between">
                <span>Remaining Online (+2.36% Convenience Fee)</span>
                <span className="font-mono font-bold">
                  {formatInr(splitPreview.onlineGrossUp.grossAmountPaise)}
                </span>
              </div>
              <p className="text-[11px] opacity-80">
                Cash {formatInr(splitPreview.cashPartPaise)} + Online Base{" "}
                {formatInr(splitPreview.onlineGrossUp.baseAmountPaise)} + Fee{" "}
                {formatInr(splitPreview.onlineGrossUp.convenienceFeePaise)}
              </p>
            </div>
          )}

          {statusMsg && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              {statusMsg}
            </p>
          )}

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveDraft()}
                className="rounded-xl border border-stone-300 bg-stone-100 px-3 py-2.5 text-xs font-bold text-stone-800 transition hover:bg-stone-200 disabled:opacity-50"
              >
                Save Draft (Ctrl+S)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleFinalizeCashAndPrint()}
                className="rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50"
              >
                Cash Paid &amp; Print (F8)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || !online || folio.baseBalanceDuePaise <= 0}
                title={!online ? "Requires internet connection" : undefined}
                onClick={() => void handleRazorpayCheckout()}
                className="rounded-xl bg-amber-800 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {online
                  ? `Razorpay (${formatInr(splitPreview.onlineGrossUp.grossAmountPaise)})`
                  : "Razorpay (Offline)"}
              </button>
              <button
                type="button"
                onClick={handleSendWhatsAppBill}
                className="rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
              >
                WhatsApp Bill (F9)
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setInvoice(
                  serializeCleanInvoice({
                    invoiceNumber,
                    templateId,
                    editedAt,
                    bookingCode: booking.booking_code,
                    guestName: booking.guest_name,
                    roomLabel: `Room ${booking.room_number} (${booking.room_name})`,
                    checkInDate: booking.check_in_date,
                    checkOutDate: booking.check_out_date,
                    billStatus,
                    gstEnabled,
                    gstin,
                    roomTotalPaise: booking.room_total_paise,
                    extraChargesPaise,
                    discountPaise,
                    advancePaidPaise: booking.advance_paid_paise,
                    roomLines: localRoomLines,
                    upiId,
                    upiPayeeName,
                    items: items.map((it) => ({
                      ...it,
                      unit: it.isCookingService
                        ? "KG"
                        : menu.find((m) => m.id === it.menuItemId)?.unit,
                    })),
                  })
                )
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 transition hover:bg-stone-100"
            >
              Preview Consolidated Invoice &amp; Templates
            </button>

            {folio.baseBalanceDuePaise > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowUpiQr((prev) => !prev)}
                  className="w-full rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900 transition hover:bg-sky-100 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200"
                >
                  {showUpiQr
                    ? "Hide UPI Payment QR"
                    : `Show UPI Payment QR (${formatInr(folio.baseBalanceDuePaise)})`}
                </button>
                {showUpiQr && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-white p-3 dark:border-[#292524] dark:bg-[#141210]">
                    <UpiQrCode
                      uri={
                        buildUpiPaymentUri({
                          upiId,
                          payeeName: upiPayeeName,
                          amountPaise: folio.baseBalanceDuePaise,
                          transactionNote: `Bill ${invoiceNumber}`,
                        }) ?? ""
                      }
                      size={110}
                    />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-bold text-stone-900 dark:text-[#F5F5F4]">
                        Scan &amp; Pay Exact Balance
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                        {formatInr(folio.baseBalanceDuePaise)}
                      </p>
                      <p className="mt-1 truncate font-mono text-[11px] text-stone-500 dark:text-[#A8A29E]">
                        {upiId}
                      </p>
                      <p className="text-[10px] text-stone-400">
                        {upiPayeeName} &middot; ₹0 Fee
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {billStatus === "FINALIZED" && booking?.status !== "CHECKED_OUT" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCheckoutRoom()}
                className="w-full rounded-xl bg-stone-900 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-stone-800 disabled:opacity-50"
              >
                Mark Checked-Out &amp; Free Room
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-2 border-t border-stone-200 bg-white px-4 py-2.5 shadow-lg lg:hidden print:hidden">
        <div>
          <span className="block text-[10px] text-stone-500">Balance Due</span>
          <span className="font-mono text-base font-extrabold text-emerald-700">
            {formatInr(folio.baseBalanceDuePaise)}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveDraft()}
            className="rounded-lg bg-stone-200 px-3 py-2 text-xs font-bold text-stone-800"
          >
            Save Bill
          </button>
          <button
            type="button"
            onClick={handleSendWhatsAppBill}
            className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"
          >
            WhatsApp
          </button>
        </div>
      </div>

      {/* Split Bill / Partial Early Checkout Modal */}
      {splitModalOpen && (
        <SplitCheckoutModal
          bookingId={bookingId}
          checkInDate={booking.check_in_date}
          checkOutDate={booking.check_out_date}
          activeRooms={activeRoomLines}
          items={items}
          templateId={templateId}
          onClose={() => setSplitModalOpen(false)}
          onSuccess={(splitInvoice) => {
            setSplitModalOpen(false);
            setInvoice(splitInvoice);
            setStatusMsg(
              "Partial split checkout settled! Departing room freed on calendar."
            );
            router.refresh();
          }}
        />
      )}

      {/* Printable Clean Customer Invoice Modal (3 Templates + Switcher) */}
      {invoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 print:static print:bg-white print:p-0"
          onClick={() => setInvoice(null)}
        >
          <InvoiceTemplates
            invoice={invoice}
            templateId={templateId}
            printMode={printMode}
            onSelectTemplate={async (nextTid) => {
              setTemplateId(nextTid);
              setInvoice((prev) =>
                prev ? { ...prev, templateId: nextTid } : prev
              );
              if (online) {
                const res = await fetch(
                  `/api/dashboard/bookings/${bookingId}/bill`,
                  {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "SAVE_INVOICE_TEMPLATE",
                      templateId: nextTid,
                    }),
                  }
                );
                if (res.ok) {
                  const data = await res.json();
                  setEditedAt(data.editedAt);
                }
              }
            }}
            onPrint={() => window.print()}
            onSendWhatsApp={handleSendWhatsAppBill}
            onClose={() => setInvoice(null)}
          />
        </div>
      )}
    </div>
  );
}
