import { calculateOnlineGrossUp, type GrossUpResult } from "./folio";

export interface PosFolioItemInput {
  menuItemId?: string | null;
  itemName: string;
  quantity: number;
  unitPricePaise: number;
  weightKg?: number | null;
  isCookingService?: boolean;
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
  unitPricePaise: number;
  lineTotalPaise: number;
}

export interface CleanCustomerInvoice {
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
}

/**
 * Produces a strictly sanitized customer invoice.
 * Never exposes internal fields like purchase_price_paise, current_stock, or supplier_name.
 */
export function serializeCleanInvoice(params: {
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
  items: Array<
    PosFolioItemInput & {
      purchase_price_paise?: number;
      current_stock?: number;
      supplier_name?: string | null;
    }
  >;
}): CleanCustomerInvoice {
  const cleanItems: CleanInvoiceItem[] = params.items.map((item) => {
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
      unitPricePaise: item.unitPricePaise,
      lineTotalPaise,
    };
  });

  const calc = calculatePosFolioBalance({
    roomTotalPaise: params.roomTotalPaise,
    items: params.items,
    extraChargesPaise: params.extraChargesPaise,
    discountPaise: params.discountPaise,
    advancePaidPaise: params.advancePaidPaise,
    gstEnabled: params.gstEnabled,
  });

  return {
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
