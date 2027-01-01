import { calculateOnlineGrossUp, type GrossUpResult } from "./folio";

export interface PosFolioItemInput {
  menuItemId?: string | null;
  itemName: string;
  quantity: number;
  unit?: string;
  unitPricePaise: number;
  weightKg?: number | null;
  isCookingService?: boolean;
  orderDate?: string;
}

export type InvoiceTemplateId =
  | "COASTAL_CLASSIC"
  | "MINIMAL_MODERN"
  | "WARM_KONKAN";

export interface RoomChargeLine {
  bookingRoomId?: string;
  roomId?: string;
  roomNumber: string;
  roomName: string;
  selectedMode?: "AC" | "NON_AC";
  status?: string;
  nights: number;
  nightlyRatePaise: number;
  totalPaise: number;
}

export interface DayWiseOrderGroup {
  dateIso: string;
  dayNumber: number;
  dayLabel: string;
  items: CleanInvoiceItem[];
  dailySubtotalPaise: number;
}

export interface PosFolioCalculation {
  roomTotalPaise: number;
  foodTotalPaise: number;
  extraChargesPaise: number;
  discountPaise: number;
  advancePaidPaise: number;
  grossSubtotalPaise: number;
  gstEnabled: boolean;
  cgstPaise: number;
  sgstPaise: number;
  baseBalanceDuePaise: number;
  onlineGrossUp: GrossUpResult;
}

export function calculatePosFolioBalance(params: {
  roomTotalPaise: number;
  items: PosFolioItemInput[];
  extraChargesPaise: number;
  discountPaise: number;
  advancePaidPaise: number;
  gstEnabled?: boolean;
}): PosFolioCalculation {
  const foodTotalPaise = params.items.reduce((sum, item) => {
    if (item.isCookingService && item.weightKg && item.weightKg > 0) {
      return sum + Math.round(item.weightKg * Math.max(0, item.unitPricePaise));
    }
    return (
      sum + Math.max(0, item.quantity) * Math.max(0, item.unitPricePaise)
    );
  }, 0);
  const roomTotalPaise = Math.max(0, params.roomTotalPaise);
  const extraChargesPaise = Math.max(0, params.extraChargesPaise);
  const discountPaise = Math.max(0, params.discountPaise);
  const advancePaidPaise = Math.max(0, params.advancePaidPaise);
  const gstEnabled = Boolean(params.gstEnabled);

  const grossSubtotalPaise = roomTotalPaise + foodTotalPaise + extraChargesPaise;
  const taxablePaise = Math.max(0, grossSubtotalPaise - discountPaise);
  const cgstPaise = gstEnabled ? Math.round(taxablePaise * 0.06) : 0;
  const sgstPaise = gstEnabled ? Math.round(taxablePaise * 0.06) : 0;

  const baseBalanceDuePaise = Math.max(
    0,
    taxablePaise + cgstPaise + sgstPaise - advancePaidPaise
  );

  return {
    roomTotalPaise,
    foodTotalPaise,
    extraChargesPaise,
    discountPaise,
    advancePaidPaise,
    grossSubtotalPaise,
    gstEnabled,
    cgstPaise,
    sgstPaise,
    baseBalanceDuePaise,
    onlineGrossUp: calculateOnlineGrossUp(baseBalanceDuePaise),
  };
}

export function calculateSplitPaymentGrossUp(params: {
  baseBalanceDuePaise: number;
  cashPartPaise: number;
}): {
  cashPartPaise: number;
  remainingOnlineBasePaise: number;
  onlineGrossUp: GrossUpResult;
  totalCollectedAcrossModesPaise: number;
} {
  const base = Math.max(0, params.baseBalanceDuePaise);
  const cashPartPaise = Math.min(base, Math.max(0, params.cashPartPaise));
  const remainingOnlineBasePaise = Math.max(0, base - cashPartPaise);
  const onlineGrossUp = calculateOnlineGrossUp(remainingOnlineBasePaise);
  return {
    cashPartPaise,
    remainingOnlineBasePaise,
    onlineGrossUp,
    totalCollectedAcrossModesPaise: cashPartPaise + onlineGrossUp.grossAmountPaise,
  };
}

export interface CleanInvoiceItem {
  name: string;
  quantity: number;
  unit?: string;
  unitPricePaise: number;
  lineTotalPaise: number;
  orderDate?: string;
}

export interface CleanCustomerInvoice {
  invoiceNumber?: string;
  templateId?: InvoiceTemplateId;
  editedAt?: string;
  bookingCode: string;
  guestName: string;
  roomLabel: string;
  checkInDate: string;
  checkOutDate: string;
  billStatus: "DRAFT" | "FINALIZED";
  gstEnabled: boolean;
  gstin?: string | null;
  cgstPaise: number;
  sgstPaise: number;
  roomTotalPaise: number;
  extraChargesPaise: number;
  discountPaise: number;
  advancePaidPaise: number;
  foodTotalPaise: number;
  baseBalanceDuePaise: number;
  items: CleanInvoiceItem[];
  dayGroups?: DayWiseOrderGroup[];
  roomLines?: RoomChargeLine[];
  upiId?: string | null;
  upiPayeeName?: string | null;
}

export function groupItemsByDay(
  items: CleanInvoiceItem[],
  checkInDate: string,
  checkOutDate?: string
): DayWiseOrderGroup[] {
  const byDate = new Map<string, CleanInvoiceItem[]>();
  const fallbackDate = checkInDate.slice(0, 10);
  const maxDate = checkOutDate ? checkOutDate.slice(0, 10) : null;

  for (const item of items) {
    const d = (item.orderDate ?? fallbackDate).slice(0, 10);
    const list = byDate.get(d) ?? [];
    list.push(item);
    byDate.set(d, list);
  }

  const sortedDates = Array.from(byDate.keys()).sort((a, b) =>
    a.localeCompare(b)
  );
  const checkInMs = new Date(`${fallbackDate}T00:00:00Z`).getTime();

  return sortedDates.map((dateIso, idx) => {
    const rawGroupItems = byDate.get(dateIso) ?? [];
    // Safety-net consolidation by (normalized name, unitPricePaise) within the day
    const mergedMap = new Map<string, CleanInvoiceItem>();
    for (const it of rawGroupItems) {
      const key = `${it.name.trim().toLowerCase()}|${it.unitPricePaise}`;
      const existing = mergedMap.get(key);
      if (existing) {
        existing.quantity += it.quantity;
        existing.lineTotalPaise += it.lineTotalPaise;
      } else {
        mergedMap.set(key, { ...it });
      }
    }
    const groupItems = Array.from(mergedMap.values());
    const dailySubtotalPaise = groupItems.reduce(
      (sum, it) => sum + it.lineTotalPaise,
      0
    );
    const currentMs = new Date(`${dateIso}T00:00:00Z`).getTime();
    const diffDays = Number.isFinite(currentMs - checkInMs)
      ? Math.round((currentMs - checkInMs) / 86400000) + 1
      : idx + 1;
    const isOutOfRange =
      diffDays < 1 || (maxDate !== null && dateIso > maxDate);
    return {
      dateIso,
      dayNumber: isOutOfRange ? 0 : diffDays,
      dayLabel: isOutOfRange ? "Out-of-Range Date" : `Day ${diffDays}`,
      items: groupItems,
      dailySubtotalPaise,
    };
  });
}

/**
 * Produces a strictly sanitized customer invoice.
 * Never exposes internal fields like purchase_price_paise, current_stock, or supplier_name.
 */
export function serializeCleanInvoice(params: {
  invoiceNumber?: string;
  templateId?: InvoiceTemplateId;
  editedAt?: string;
  bookingCode: string;
  guestName: string;
  roomLabel: string;
  checkInDate: string;
  checkOutDate: string;
  billStatus: "DRAFT" | "FINALIZED";
  gstEnabled?: boolean;
  gstin?: string | null;
  roomTotalPaise: number;
  extraChargesPaise: number;
  discountPaise: number;
  advancePaidPaise: number;
  roomLines?: RoomChargeLine[];
  upiId?: string | null;
  upiPayeeName?: string | null;
  items: Array<
    PosFolioItemInput & {
      purchase_price_paise?: number;
      current_stock?: number;
      supplier_name?: string | null;
    }
  >;
}): CleanCustomerInvoice {
  const cleanItemsWithDate = params.items.map((item) => {
    const lineTotalPaise =
      item.isCookingService && item.weightKg && item.weightKg > 0
        ? Math.round(item.weightKg * Math.max(0, item.unitPricePaise))
        : item.quantity * item.unitPricePaise;
    return {
      name:
        item.isCookingService && item.weightKg
          ? `${item.itemName} (${item.weightKg} kg)`
          : item.itemName,
      quantity: item.quantity,
      unit: item.isCookingService ? "KG" : item.unit,
      unitPricePaise: item.unitPricePaise,
      lineTotalPaise,
      orderDate: item.orderDate ?? params.checkInDate,
    };
  });

  const cleanItems: CleanInvoiceItem[] = cleanItemsWithDate.map(
    ({ name, quantity, unit, unitPricePaise, lineTotalPaise }) => ({
      name,
      quantity,
      unit,
      unitPricePaise,
      lineTotalPaise,
    })
  );

  const calc = calculatePosFolioBalance({
    roomTotalPaise: params.roomTotalPaise,
    items: params.items,
    extraChargesPaise: params.extraChargesPaise,
    discountPaise: params.discountPaise,
    advancePaidPaise: params.advancePaidPaise,
    gstEnabled: params.gstEnabled,
  });

  const dayGroups = groupItemsByDay(
    cleanItemsWithDate,
    params.checkInDate,
    params.checkOutDate
  );

  return {
    invoiceNumber: params.invoiceNumber,
    templateId: params.templateId ?? "COASTAL_CLASSIC",
    editedAt: params.editedAt,
    bookingCode: params.bookingCode,
    guestName: params.guestName,
    roomLabel: params.roomLabel,
    checkInDate: params.checkInDate,
    checkOutDate: params.checkOutDate,
    billStatus: params.billStatus,
    gstEnabled: calc.gstEnabled,
    gstin: params.gstin ?? null,
    cgstPaise: calc.cgstPaise,
    sgstPaise: calc.sgstPaise,
    roomTotalPaise: calc.roomTotalPaise,
    extraChargesPaise: calc.extraChargesPaise,
    discountPaise: calc.discountPaise,
    advancePaidPaise: calc.advancePaidPaise,
    foodTotalPaise: calc.foodTotalPaise,
    baseBalanceDuePaise: calc.baseBalanceDuePaise,
    items: cleanItems,
    dayGroups,
    roomLines: params.roomLines,
    upiId: params.upiId,
    upiPayeeName: params.upiPayeeName,
  };
}

export function calculateSplitCheckoutTotals(params: {
  departingRooms: Array<{ nightlyRatePaise: number; checkInDate: string }>;
  actualCheckOutDate: string;
  assignedFoodTotalPaise: number;
  sharedFoodSplitPaise?: number;
}): {
  actualNights: number;
  departingRoomTotalPaise: number;
  departingFoodTotalPaise: number;
  departingGrandTotalPaise: number;
} {
  let departingRoomTotalPaise = 0;
  let actualNights = 1;
  for (const r of params.departingRooms) {
    const nights = Math.max(
      1,
      Math.round(
        (new Date(params.actualCheckOutDate).getTime() -
          new Date(r.checkInDate).getTime()) /
          86400000
      ) || 1
    );
    actualNights = nights;
    departingRoomTotalPaise += Math.max(0, r.nightlyRatePaise) * nights;
  }
  const departingFoodTotalPaise =
    Math.max(0, params.assignedFoodTotalPaise) +
    Math.max(0, params.sharedFoodSplitPaise ?? 0);
  return {
    actualNights,
    departingRoomTotalPaise,
    departingFoodTotalPaise,
    departingGrandTotalPaise: departingRoomTotalPaise + departingFoodTotalPaise,
  };
}

export function rankTop24MenuItems<
  T extends { id: string; is_available?: boolean; sales_count?: number },
>(items: T[], orderCounts: Record<string, number> = {}): T[] {
  return [...items]
    .filter((item) => item.is_available !== false)
    .sort((a, b) => {
      const scoreA = orderCounts[a.id] ?? a.sales_count ?? 0;
      const scoreB = orderCounts[b.id] ?? b.sales_count ?? 0;
      return scoreB - scoreA;
    })
    .slice(0, 24);
}
