export const RAZORPAY_FEE_RATE = 0.0236; // 2% + 18% GST
export const POLICY_VERSION = "2026-12-v1";

export interface GrossUpResult {
  baseAmountPaise: number;
  convenienceFeePaise: number;
  grossAmountPaise: number;
}

/**
 * Gross-up formula so the homestay receives the exact Base Amount net of Razorpay's 2.36% fee:
 * Final Online Payable = ceil(Base / (1 - 0.0236)) = ceil(Base / 0.9764)
 */
export function calculateOnlineGrossUp(baseAmountPaise: number): GrossUpResult {
  if (baseAmountPaise <= 0) {
    return { baseAmountPaise: 0, convenienceFeePaise: 0, grossAmountPaise: 0 };
  }

  const baseRupees = baseAmountPaise / 100;
  const grossRupees = Math.ceil(baseRupees / (1 - RAZORPAY_FEE_RATE));
  const grossAmountPaise = grossRupees * 100;
  const convenienceFeePaise = Math.max(0, grossAmountPaise - baseAmountPaise);

  return {
    baseAmountPaise,
    convenienceFeePaise,
    grossAmountPaise,
  };
}

/**
 * Checks whether any night in [checkInDate, checkOutDate) falls in Peak Season
 * (Dec 24 - Jan 2 or May 1 - May 31).
 */
export function isPeakSeasonStay(
  checkInDate: string,
  checkOutDate: string
): boolean {
  const [y1, m1, d1] = checkInDate.split("-").map(Number);
  const [y2, m2, d2] = checkOutDate.split("-").map(Number);
  const cursor = new Date(Date.UTC(y1, m1 - 1, d1));
  const end = new Date(Date.UTC(y2, m2 - 1, d2));

  while (cursor < end) {
    const month = cursor.getUTCMonth() + 1;
    const day = cursor.getUTCDate();
    if (
      (month === 12 && day >= 24) ||
      (month === 1 && day <= 2) ||
      month === 5
    ) {
      return true;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return false;
}

export type RefundTier =
  | "PEAK_NON_REFUNDABLE"
  | "15_PLUS_DAYS"
  | "7_TO_14_DAYS"
  | "UNDER_7_DAYS";

export interface RefundCalculationResult {
  tier: RefundTier;
  refundPercentage: number;
  refundAmountPaise: number;
  hoursUntilCheckIn: number;
  reason: string;
}

/**
 * Industry-standard Tiered Homestay Cancellation Calculator:
 * - Peak Dates (Dec 24-Jan 2, May): 0% refund
 * - 15+ days (360+ hrs) before check-in: 100% of base advance
 * - 7-14 days (168 to <360 hrs): 50% of base advance
 * - Under 7 days (<168 hrs): 0% refund
 */
export function calculateTieredRefund(params: {
  advancePaidPaise: number;
  checkInDate: string;
  isPeakSeason: boolean;
  now?: Date;
}): RefundCalculationResult {
  const { advancePaidPaise, checkInDate, isPeakSeason } = params;
  const now = params.now ?? new Date();

  // Check-in is 12:00 PM IST = 06:30 UTC
  const [y, m, d] = checkInDate.split("-").map(Number);
  const checkInUtc = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  const hoursUntilCheckIn = (checkInUtc.getTime() - now.getTime()) / 3600000;

  if (isPeakSeason) {
    return {
      tier: "PEAK_NON_REFUNDABLE",
      refundPercentage: 0,
      refundAmountPaise: 0,
      hoursUntilCheckIn,
      reason: "Peak-season bookings (Dec 24–Jan 2 / May) are non-refundable.",
    };
  }

  if (hoursUntilCheckIn >= 15 * 24) {
    return {
      tier: "15_PLUS_DAYS",
      refundPercentage: 100,
      refundAmountPaise: advancePaidPaise,
      hoursUntilCheckIn,
      reason: "15+ days before check-in: 100% refund of advance (gateway fee non-refundable).",
    };
  }

  if (hoursUntilCheckIn >= 7 * 24) {
    return {
      tier: "7_TO_14_DAYS",
      refundPercentage: 50,
      refundAmountPaise: Math.round(advancePaidPaise * 0.5),
      hoursUntilCheckIn,
      reason: "7–14 days before check-in: 50% refund of advance.",
    };
  }

  return {
    tier: "UNDER_7_DAYS",
    refundPercentage: 0,
    refundAmountPaise: 0,
    hoursUntilCheckIn,
    reason: "Less than 7 days before check-in: non-refundable.",
  };
}
