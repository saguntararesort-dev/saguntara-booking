export interface SeasonalRateWindow {
  start_date: string;
  end_date: string;
  nightly_rate_paise: number;
}

export interface RoomPricingInput {
  baseRatePaise: number;
  extraAdultRatePaise: number;
  adults: number;
  baseOccupancy?: number;
  checkInDate: string;
  checkOutDate: string;
  seasonalRates?: SeasonalRateWindow[];
}

export interface NightBreakdown {
  date: string;
  baseOrSeasonalPaise: number;
  extraAdultPaise: number;
  nightTotalPaise: number;
}

export interface RoomPricingResult {
  nights: number;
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

/**
 * Calculates authoritative server-side room total and exact 50% Razorpay advance.
 * Never trust client-supplied prices or totals.
 */
export function calculateRoomPricing(input: RoomPricingInput): RoomPricingResult {
  const checkIn = parseUtcDate(input.checkInDate);
  const checkOut = parseUtcDate(input.checkOutDate);

  if (checkOut <= checkIn) {
    throw new Error("Check-out date must be after check-in date");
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
    const baseOrSeasonalPaise = matchingSeason
      ? matchingSeason.nightly_rate_paise
      : input.baseRatePaise;

    breakdown.push({
      date: nightStr,
      baseOrSeasonalPaise,
      extraAdultPaise,
      nightTotalPaise: baseOrSeasonalPaise + extraAdultPaise,
    });

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const roomTotalPaise = breakdown.reduce(
    (sum, night) => sum + night.nightTotalPaise,
    0
  );
  const advanceAmountPaise = Math.round(roomTotalPaise * 0.5);

  return {
    nights: breakdown.length,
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
