import { describe, expect, it } from "vitest";
import { formatDateDDMMYYYY } from "@/lib/date";
import { calculateRoomPricing } from "@/services/pricing";

describe("calculateRoomPricing", () => {
  it("calculates base rate and exact 50% advance for multi-night stays", () => {
    const result = calculateRoomPricing({
      baseRatePaise: 300000, // ₹3,000/night
      extraAdultRatePaise: 50000,
      adults: 2,
      checkInDate: "2026-12-10",
      checkOutDate: "2026-12-13",
    });

    expect(result.nights).toBe(3);
    expect(result.roomTotalPaise).toBe(900000);
    expect(result.advanceAmountPaise).toBe(450000);
    expect(result.balanceAfterAdvancePaise).toBe(450000);
  });

  it("applies seasonal rate overrides and extra adult charges accurately", () => {
    const result = calculateRoomPricing({
      baseRatePaise: 250000,
      extraAdultRatePaise: 60000,
      adults: 3, // 1 extra adult above base occupancy 2
      checkInDate: "2026-12-24",
      checkOutDate: "2026-12-27", // nights: 24, 25, 26
      seasonalRates: [
        {
          start_date: "2026-12-25",
          end_date: "2026-12-26",
          nightly_rate_paise: 400000,
        },
      ],
    });

    // Night 24: 250000 + 60000 = 310000
    // Night 25: 400000 + 60000 = 460000
    // Night 26: 400000 + 60000 = 460000
    expect(result.nights).toBe(3);
    expect(result.roomTotalPaise).toBe(1230000);
    expect(result.advanceAmountPaise).toBe(615000);
  });

  it("throws when check-out is on or before check-in", () => {
    expect(() =>
      calculateRoomPricing({
        baseRatePaise: 200000,
        extraAdultRatePaise: 0,
        adults: 2,
        checkInDate: "2026-12-10",
        checkOutDate: "2026-12-10",
      })
    ).toThrow("Check-out date must be after check-in date");
  });

  it("formats ISO dates as DD/MM/YYYY", () => {
    expect(formatDateDDMMYYYY("2026-12-04")).toBe("04/12/2026");
    expect(formatDateDDMMYYYY(null)).toBe("—");
  });
});
