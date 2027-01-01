export type ExpensePaymentStatus = "PAID" | "UDHARI_PENDING";
export type ProfitBucketCategory =
  | "EMI"
  | "MAINTENANCE"
  | "VENDOR_RESERVE"
  | "OFF_SEASON"
  | "INVESTMENT"
  | "OWNER_DRAW";

export interface FinanceBookingInput {
  id: string;
  booking_code: string;
  customer_id?: string | null;
  guest_name: string;
  guest_phone: string;
  check_in_date: string;
  check_out_date: string;
  status: string;
  room_total_paise: number;
  food_total_paise: number;
  extra_charges_paise: number;
  discount_paise: number;
  advance_paid_paise: number;
  final_balance_paise: number;
  bill_status: string;
}

export interface FinanceBookingRoomInput {
  id: string;
  booking_id: string;
  room_id: string;
  room_number: string;
  room_name: string;
  check_in_date: string;
  check_out_date: string;
  nightly_rate_paise: number;
  gross_amount_paise?: number | null;
  discount_amount_paise?: number | null;
  net_amount_paise?: number | null;
}

export interface FinanceFoodOrderInput {
  id: string;
  booking_id: string;
  item_name_snapshot: string;
  quantity: number;
  unit_price_paise: number;
  total_price_paise: number;
  gross_amount_paise?: number | null;
  discount_amount_paise?: number | null;
  net_amount_paise?: number | null;
  is_cooking_service: boolean;
  order_date?: string | null;
  created_at: string;
  item_type?: string | null;
  cuisine_type?: string | null;
  unit?: string | null;
  item_code?: string | null;
}

export interface FinanceExpenseInput {
  id: string;
  category: string;
  description: string;
  amount_paise: number;
  expense_date: string;
  vendor_name?: string | null;
  payment_status?: string | null;
  paid_at?: string | null;
}

export interface ProfitBucketInput {
  id: string;
  name: string;
  category: ProfitBucketCategory;
  monthly_target_paise: number;
  total_goal_paise: number;
  transferred_total_paise: number;
  priority_order: number;
  is_active: boolean;
}

export const DEFAULT_PROFIT_BUCKETS: ProfitBucketInput[] = [
  {
    id: "default-home-loan",
    name: "Home Loan EMI",
    category: "EMI",
    monthly_target_paise: 1250000,
    total_goal_paise: 0,
    transferred_total_paise: 0,
    priority_order: 1,
    is_active: true,
  },
  {
    id: "default-bajaj-emi",
    name: "Bajaj Finance EMI",
    category: "EMI",
    monthly_target_paise: 800000,
    total_goal_paise: 0,
    transferred_total_paise: 0,
    priority_order: 2,
    is_active: true,
  },
  {
    id: "default-child-lic",
    name: "Child LIC",
    category: "INVESTMENT",
    monthly_target_paise: 83400,
    total_goal_paise: 0,
    transferred_total_paise: 0,
    priority_order: 3,
    is_active: true,
  },
  {
    id: "default-alto-fuel",
    name: "Alto Fuel Budget",
    category: "MAINTENANCE",
    monthly_target_paise: 300000,
    total_goal_paise: 0,
    transferred_total_paise: 0,
    priority_order: 4,
    is_active: true,
  },
  {
    id: "default-vendor-buffer",
    name: "Vendor Udhari Buffer",
    category: "VENDOR_RESERVE",
    monthly_target_paise: 500000,
    total_goal_paise: 0,
    transferred_total_paise: 0,
    priority_order: 5,
    is_active: true,
  },
  {
    id: "default-damp-proofing",
    name: "Damp-Proofing Fund",
    category: "MAINTENANCE",
    monthly_target_paise: 0,
    total_goal_paise: 20000000,
    transferred_total_paise: 0,
    priority_order: 6,
    is_active: true,
  },
  {
    id: "default-off-season",
    name: "Off-Season EMI Reserve",
    category: "OFF_SEASON",
    monthly_target_paise: 1000000,
    total_goal_paise: 0,
    transferred_total_paise: 0,
    priority_order: 7,
    is_active: true,
  },
];

function diffNights(checkIn: string, checkOut: string): number {
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime();
  return Math.max(1, Math.round(ms / 86400000) || 1);
}

function classifyOrderBucket(
  o: FinanceFoodOrderInput
): "FOOD" | "BEVERAGES" | "RETAIL" | "ADDONS" | "COOKING" {
  if (o.is_cooking_service) return "COOKING";
  const code = (o.item_code ?? "").toUpperCase();
  if (code.startsWith("AD-")) return "ADDONS";
  if (o.cuisine_type === "BEVERAGE" || code.startsWith("BV-")) return "BEVERAGES";
  if (o.item_type === "RETAIL") return "RETAIL";
  return "FOOD";
}

export function computeVyaparFinanceReport(params: {
  startDate: string;
  endDate: string;
  todayIso: string;
  bookings: FinanceBookingInput[];
  bookingRooms: FinanceBookingRoomInput[];
  foodOrders: FinanceFoodOrderInput[];
  expenses: FinanceExpenseInput[];
}) {
  const { startDate, endDate, todayIso, bookings, bookingRooms, foodOrders, expenses } = params;

  const validBookings = bookings.filter((b) => b.status !== "CANCELLED" && b.status !== "EXPIRED");
  const bookingMap = new Map(validBookings.map((b) => [b.id, b]));

  // 1. Line-item Room Audit (gross, discount, net)
  const roomAuditMap = new Map<
    string,
    {
      roomId: string;
      roomNumber: string;
      roomName: string;
      nights: number;
      grossPaise: number;
      discountPaise: number;
      netPaise: number;
    }
  >();

  let netRoomRevenueFromLines = 0;
  let grossRoomTariffPaise = 0;
  let roomDiscountPaise = 0;
  const dailyMap = new Map<
    string,
    { date: string; roomPaise: number; foodPaise: number; expensesPaise: number }
  >();

  const ensureDay = (dateIso: string) => {
    const key = dateIso.slice(0, 10);
    let row = dailyMap.get(key);
    if (!row) {
      row = { date: key, roomPaise: 0, foodPaise: 0, expensesPaise: 0 };
      dailyMap.set(key, row);
    }
    return row;
  };

  // Group valid booking_rooms by booking_id so invoice-level discounts
  // (bookings.discount_paise) can be allocated accurately across each room.
  const bookingRoomsByBookingId = new Map<string, FinanceBookingRoomInput[]>();
  for (const br of bookingRooms) {
    if (!bookingMap.has(br.booking_id)) continue;
    const list = bookingRoomsByBookingId.get(br.booking_id) ?? [];
    list.push(br);
    bookingRoomsByBookingId.set(br.booking_id, list);
  }

  for (const [bookingId, lines] of bookingRoomsByBookingId.entries()) {
    const booking = bookingMap.get(bookingId);
    if (!booking) continue;

    const lineMeta = lines.map((br) => {
      const nights = diffNights(br.check_in_date, br.check_out_date);
      const gross = br.gross_amount_paise ?? br.nightly_rate_paise * nights;
      const explicitDiscount = Math.max(0, br.discount_amount_paise ?? 0);
      return { br, nights, gross, explicitDiscount };
    });

    const explicitDiscountSum = lineMeta.reduce(
      (sum, item) => sum + item.explicitDiscount,
      0
    );
    const unallocatedDiscount = Math.max(
      0,
      Math.max(0, booking.discount_paise ?? 0) - explicitDiscountSum
    );

    const totalAvailableGross = lineMeta.reduce(
      (sum, item) => sum + Math.max(0, item.gross - item.explicitDiscount),
      0
    );
    let discountLeft = Math.min(unallocatedDiscount, totalAvailableGross);
    const lineCount = lineMeta.length;

    lineMeta.forEach(({ br, nights, gross, explicitDiscount }, idx) => {
      const availableGross = Math.max(0, gross - explicitDiscount);
      let extraDiscount = 0;

      if (discountLeft > 0 && availableGross > 0) {
        if (idx === lineCount - 1) {
          extraDiscount = Math.min(availableGross, discountLeft);
        } else if (totalAvailableGross > 0) {
          const share = Math.round(
            (unallocatedDiscount * availableGross) / totalAvailableGross
          );
          extraDiscount = Math.min(availableGross, discountLeft, share);
        } else {
          const equalShare = Math.round(unallocatedDiscount / lineCount);
          extraDiscount = Math.min(availableGross, discountLeft, equalShare);
        }
        discountLeft -= extraDiscount;
      }

      const discount = Math.min(gross, explicitDiscount + extraDiscount);
      const net =
        extraDiscount > 0
          ? Math.max(0, gross - discount)
          : (br.net_amount_paise ?? Math.max(0, gross - discount));

      grossRoomTariffPaise += gross;
      roomDiscountPaise += discount;
      netRoomRevenueFromLines += net;

      const existing = roomAuditMap.get(br.room_id) ?? {
        roomId: br.room_id,
        roomNumber: br.room_number,
        roomName: br.room_name,
        nights: 0,
        grossPaise: 0,
        discountPaise: 0,
        netPaise: 0,
      };
      existing.nights += nights;
      existing.grossPaise += gross;
      existing.discountPaise += discount;
      existing.netPaise += net;
      roomAuditMap.set(br.room_id, existing);

      ensureDay(br.check_in_date).roomPaise += net;
    });

    // If rounding left a few paise unallocated due to earlier caps, apply to any line with room left
    if (discountLeft > 0) {
      for (const { br, gross, explicitDiscount } of lineMeta) {
        if (discountLeft <= 0) break;
        const existing = roomAuditMap.get(br.room_id);
        if (!existing) continue;
        const headroom = Math.max(0, existing.netPaise);
        if (headroom <= 0 || gross - explicitDiscount <= 0) continue;
        const add = Math.min(headroom, discountLeft);
        existing.discountPaise += add;
        existing.netPaise -= add;
        roomDiscountPaise += add;
        netRoomRevenueFromLines -= add;
        ensureDay(br.check_in_date).roomPaise -= add;
        discountLeft -= add;
      }
    }
  }

  // Fallback if bookings exist without booking_rooms rows
  const roomsWithLines = new Set(bookingRooms.map((br) => br.booking_id));
  for (const b of validBookings) {
    if (roomsWithLines.has(b.id)) continue;
    const gross = b.room_total_paise;
    const net = Math.max(0, b.room_total_paise - b.discount_paise);
    grossRoomTariffPaise += gross;
    roomDiscountPaise += b.discount_paise;
    netRoomRevenueFromLines += net;
    ensureDay(b.check_in_date).roomPaise += net;
  }

  // 2. Line-item Food / Beverage / Retail / Add-on / Per-Kg Cooking
  let malvaniFoodPaise = 0;
  let beveragesPaise = 0;
  let retailPaise = 0;
  let addonsPaise = 0;
  let perKgCookingPaise = 0;

  const productMap = new Map<
    string,
    {
      name: string;
      bucket: "FOOD" | "BEVERAGES" | "RETAIL" | "ADDONS" | "COOKING";
      qty: number;
      unit: string;
      grossPaise: number;
      discountPaise: number;
      netPaise: number;
    }
  >();

  for (const o of foodOrders) {
    if (!bookingMap.has(o.booking_id)) continue;
    const gross = o.gross_amount_paise ?? o.total_price_paise;
    const discount = Math.max(0, o.discount_amount_paise ?? 0);
    const net = o.net_amount_paise ?? Math.max(0, gross - discount);
    const bucket = classifyOrderBucket(o);

    if (bucket === "COOKING") perKgCookingPaise += net;
    else if (bucket === "BEVERAGES") beveragesPaise += net;
    else if (bucket === "RETAIL") retailPaise += net;
    else if (bucket === "ADDONS") addonsPaise += net;
    else malvaniFoodPaise += net;

    const orderDay = (o.order_date ?? o.created_at).slice(0, 10);
    if (orderDay >= startDate && orderDay <= endDate) {
      ensureDay(orderDay).foodPaise += net;
    }

    const key = `${o.item_name_snapshot.trim().toLowerCase()}|${bucket}`;
    const existing = productMap.get(key) ?? {
      name: o.item_name_snapshot,
      bucket,
      qty: 0,
      unit: o.is_cooking_service ? "KG" : (o.unit ?? "PLATE"),
      grossPaise: 0,
      discountPaise: 0,
      netPaise: 0,
    };
    existing.qty += o.quantity;
    existing.grossPaise += gross;
    existing.discountPaise += discount;
    existing.netPaise += net;
    productMap.set(key, existing);
  }

  const netFoodAllPaise =
    malvaniFoodPaise + beveragesPaise + retailPaise + addonsPaise + perKgCookingPaise;
  const extraChargesPaise = validBookings.reduce(
    (s, b) => s + (b.extra_charges_paise ?? 0),
    0
  );
  const totalNetBilledPaise = netRoomRevenueFromLines + netFoodAllPaise + extraChargesPaise;

  // 3. Accrual vs Cash Separation (Advance Liability for future check-ins)
  let advanceLiabilityPaise = 0;
  let collectedCashActiveCompletedPaise = 0;
  let pendingReceivablesPaise = 0;

  const partyMap = new Map<
    string,
    {
      customerId: string | null;
      partyName: string;
      phone: string;
      stays: number;
      totalBilledPaise: number;
      collectedPaise: number;
      pendingPaise: number;
    }
  >();

  for (const b of validBookings) {
    const bookingGross =
      b.room_total_paise +
      b.food_total_paise +
      (b.extra_charges_paise ?? 0) -
      b.discount_paise;
    const netBilled = Math.max(0, bookingGross);
    const pending = Math.max(0, b.final_balance_paise ?? 0);
    const collected =
      b.bill_status === "FINALIZED"
        ? netBilled
        : Math.max(0, Math.min(netBilled, b.advance_paid_paise ?? 0));

    pendingReceivablesPaise += pending;

    if (b.check_in_date > todayIso) {
      // Unearned advance liability for future check-in
      advanceLiabilityPaise += b.advance_paid_paise ?? 0;
    } else {
      collectedCashActiveCompletedPaise += collected;
    }

    const partyKey = b.customer_id || b.guest_phone.replace(/[^0-9]/g, "") || b.guest_name.toLowerCase();
    const party = partyMap.get(partyKey) ?? {
      customerId: b.customer_id ?? null,
      partyName: b.guest_name,
      phone: b.guest_phone,
      stays: 0,
      totalBilledPaise: 0,
      collectedPaise: 0,
      pendingPaise: 0,
    };
    party.stays += 1;
    party.totalBilledPaise += netBilled;
    party.collectedPaise += collected;
    party.pendingPaise += pending;
    partyMap.set(partyKey, party);
  }

  // 4. Expenses & Vendor Udhari (Accounts Payable)
  let totalExpensesPaidPaise = 0;
  let totalUdhariPendingPaise = 0;
  const expenseCatMap = new Map<string, number>();

  for (const exp of expenses) {
    const status = (exp.payment_status ?? "PAID").toUpperCase();
    if (status === "UDHARI_PENDING") totalUdhariPendingPaise += exp.amount_paise;
    else totalExpensesPaidPaise += exp.amount_paise;

    expenseCatMap.set(
      exp.category,
      (expenseCatMap.get(exp.category) ?? 0) + exp.amount_paise
    );
    ensureDay(exp.expense_date).expensesPaise += exp.amount_paise;
  }

  const totalExpensesPaise = totalExpensesPaidPaise + totalUdhariPendingPaise;
  const trueCashProfitPaise = collectedCashActiveCompletedPaise - totalExpensesPaise;

  const productReport = Array.from(productMap.values())
    .sort((a, b) => b.netPaise - a.netPaise)
    .map((p) => ({
      ...p,
      sharePercent:
        netFoodAllPaise > 0
          ? Number(((p.netPaise / netFoodAllPaise) * 100).toFixed(1))
          : 0,
    }));

  const partyReport = Array.from(partyMap.values()).sort(
    (a, b) => b.totalBilledPaise - a.totalBilledPaise
  );

  const discountAudit = Array.from(roomAuditMap.values())
    .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))
    .map((r) => ({
      ...r,
      avgNetRatePerNightPaise:
        r.nights > 0 ? Math.round(r.netPaise / r.nights) : 0,
    }));

  const expenseBreakdown = Array.from(expenseCatMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, amountPaise]) => ({
      category,
      amountPaise,
      percent:
        totalExpensesPaise > 0
          ? Number(((amountPaise / totalExpensesPaise) * 100).toFixed(1))
          : 0,
    }));

  const stackedSeries = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    kpis: {
      netRoomRevenuePaise: netRoomRevenueFromLines,
      netFoodRevenuePaise: netFoodAllPaise,
      malvaniFoodPaise,
      beveragesPaise,
      retailPaise,
      addonsPaise,
      perKgCookingPaise,
      extraChargesPaise,
      totalNetBilledPaise,
      grossRoomTariffPaise,
      roomDiscountPaise,
      collectedCashPaise: collectedCashActiveCompletedPaise,
      pendingReceivablesPaise,
      advanceLiabilityPaise,
      totalExpensesPaidPaise,
      totalUdhariPendingPaise,
      totalExpensesPaise,
      trueCashProfitPaise,
      reconciliationDeltaPaise:
        totalNetBilledPaise -
        (netRoomRevenueFromLines +
          malvaniFoodPaise +
          beveragesPaise +
          retailPaise +
          addonsPaise +
          perKgCookingPaise +
          extraChargesPaise),
    },
    stackedSeries,
    expenseBreakdown,
    productReport,
    partyReport,
    discountAudit,
    expenses,
  };
}

export function allocateProfitToBuckets(
  availableCashPaise: number,
  buckets: ProfitBucketInput[],
  transferredThisMonthByBucket: Record<string, number>
) {
  let remaining = Math.max(0, availableCashPaise);
  const sorted = [...buckets]
    .filter((b) => b.is_active)
    .sort((a, b) => a.priority_order - b.priority_order);

  const allocations = sorted.map((b) => {
    const alreadyThisMonth = transferredThisMonthByBucket[b.id] ?? 0;
    const goalRemaining =
      b.total_goal_paise > 0
        ? Math.max(0, b.total_goal_paise - b.transferred_total_paise)
        : 0;
    const targetForPeriod =
      b.monthly_target_paise > 0
        ? Math.max(0, b.monthly_target_paise - alreadyThisMonth)
        : Math.min(goalRemaining, remaining);

    const recommendedTransferPaise = Math.min(remaining, targetForPeriod);
    remaining = Math.max(0, remaining - recommendedTransferPaise);

    return {
      ...b,
      transferredThisMonthPaise: alreadyThisMonth,
      recommendedTransferPaise,
      goalRemainingPaise: goalRemaining,
    };
  });

  return {
    availableCashPaise,
    allocations,
    remainingSpendableCashPaise: remaining,
  };
}
