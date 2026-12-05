export interface SeasonalRateWindow {
  start_date: string;
  end_date: string;
  nightly_rate_paise: number;
}

export interface RoomPricingInput {
  baseRatePaise: number;
  weekendRatePaise?: number | null;
  extraAdultRatePaise: number;
  adults: number;
  baseOccupancy?: number;
  checkInDate: string;
  checkOutDate: string;
  seasonalRates?: SeasonalRateWindow[];
  discountEnabled?: boolean;
  discountPercent?: number;
  now?: Date;
}

export interface NightBreakdown {
  date: string;
  baseOrSeasonalPaise: number;
  extraAdultPaise: number;
  discountPaise: number;
  nightTotalPaise: number;
}

export interface RoomPricingResult {
  nights: number;
  originalTotalPaise: number;
  discountTotalPaise: number;
  roomTotalPaise: number;
  advanceAmountPaise: number;
  balanceAfterAdvancePaise: number;
  breakdown: NightBreakdown[];
}

function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isPeakBlackoutNight(date: Date): boolean {
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return (month === 12 && day >= 24) || (month === 1 && day <= 2) || month === 5;
}

function isWeekendNight(date: Date): boolean {
  const dow = date.getUTCDay(); // 0=Sun, 5=Fri, 6=Sat
  return dow === 0 || dow === 5 || dow === 6;
}

/**
 * Dynamic Pricing Waterfall Algorithm:
 * 1. Manual Peak / Seasonal Override
 * 2. Weekend Rate (Fri/Sat/Sun)
 * 3. Base Weekday Rate
 * 4. Active Discount (manual % or 10% Long-Stay 3+ nights / Early-Bird 15+ days)
 *    applied ONLY if the night is NOT a Peak Blackout Date.
 */
export function calculateRoomPricing(input: RoomPricingInput): RoomPricingResult {
  const checkIn = parseUtcDate(input.checkInDate);
  const checkOut = parseUtcDate(input.checkOutDate);

  if (checkOut <= checkIn) {
    throw new Error("Check-out date must be after check-in date");
  }

  const totalNights = Math.round(
    (checkOut.getTime() - checkIn.getTime()) / 86400000
  );
  const now = input.now ?? new Date();
  const daysUntilCheckIn = (checkIn.getTime() - now.getTime()) / 86400000;

  let activeDiscountPercent = 0;
  if (input.discountEnabled && (input.discountPercent ?? 0) > 0) {
    activeDiscountPercent = input.discountPercent ?? 0;
  } else if (input.discountEnabled) {
    if (totalNights >= 3 || daysUntilCheckIn >= 15) {
      activeDiscountPercent = 10;
    }
  }

  const baseOccupancy = input.baseOccupancy ?? 2;
  const extraAdults = Math.max(0, input.adults - baseOccupancy);
  const extraAdultPaise = extraAdults * input.extraAdultRatePaise;
  const seasonalRates = input.seasonalRates ?? [];

  const breakdown: NightBreakdown[] = [];
  const cursor = new Date(checkIn);

  while (cursor < checkOut) {
    const nightStr = formatUtcDate(cursor);
    const matchingSeason = seasonalRates.find(
      (s) => s.start_date <= nightStr && nightStr <= s.end_date
    );

    let baseOrSeasonalPaise = input.baseRatePaise;
    if (matchingSeason) {
      baseOrSeasonalPaise = matchingSeason.nightly_rate_paise;
    } else if (input.weekendRatePaise && isWeekendNight(cursor)) {
      baseOrSeasonalPaise = input.weekendRatePaise;
    }

    const grossNightPaise = baseOrSeasonalPaise + extraAdultPaise;
    const isPeak = isPeakBlackoutNight(cursor);
    const discountPaise =
      !isPeak && activeDiscountPercent > 0
        ? Math.round((grossNightPaise * activeDiscountPercent) / 100)
        : 0;

    breakdown.push({
      date: nightStr,
      baseOrSeasonalPaise,
      extraAdultPaise,
      discountPaise,
      nightTotalPaise: Math.max(0, grossNightPaise - discountPaise),
    });

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const originalTotalPaise = breakdown.reduce(
    (sum, night) => sum + night.baseOrSeasonalPaise + night.extraAdultPaise,
    0
  );
  const discountTotalPaise = breakdown.reduce(
    (sum, night) => sum + night.discountPaise,
    0
  );
  const roomTotalPaise = breakdown.reduce(
    (sum, night) => sum + night.nightTotalPaise,
    0
  );
  const advanceAmountPaise = Math.round(roomTotalPaise * 0.5);

  return {
    nights: breakdown.length,
    originalTotalPaise,
    discountTotalPaise,
    roomTotalPaise,
    advanceAmountPaise,
    balanceAfterAdvancePaise: roomTotalPaise - advanceAmountPaise,
    breakdown,
  };
}

export function formatInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}
