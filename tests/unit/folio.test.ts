import { describe, expect, it } from "vitest";
import {
  calculateOnlineGrossUp,
  calculateTieredRefund,
  isPeakSeasonStay,
} from "@/services/folio";

describe("Hotel Folio Gross-Up & Tiered Refund", () => {
  it("grosses up ₹5,000 base balance to ₹5,121 so net settlement covers 2.36% Razorpay fee", () => {
    const res = calculateOnlineGrossUp(500000); // ₹5,000
    expect(res.baseAmountPaise).toBe(500000);
    expect(res.convenienceFeePaise).toBe(12100);
    expect(res.grossAmountPaise).toBe(512100);
  });

  it("detects peak season dates (Dec 24-Jan 2 and May)", () => {
    expect(isPeakSeasonStay("2026-12-25", "2026-12-27")).toBe(true);
    expect(isPeakSeasonStay("2026-05-10", "2026-05-12")).toBe(true);
    expect(isPeakSeasonStay("2026-11-10", "2026-11-12")).toBe(false);
  });

  it("calculates tiered cancellation refunds accurately", () => {
    const advance = 300000; // ₹3,000

    // 20 days before check-in -> 100%
    const r15 = calculateTieredRefund({
      advancePaidPaise: advance,
      checkInDate: "2026-11-25",
      isPeakSeason: false,
      now: new Date("2026-11-05T00:00:00Z"),
    });
    expect(r15.tier).toBe("15_PLUS_DAYS");
    expect(r15.refundAmountPaise).toBe(300000);

    // 10 days before check-in -> 50%
    const r7 = calculateTieredRefund({
      advancePaidPaise: advance,
      checkInDate: "2026-11-25",
      isPeakSeason: false,
      now: new Date("2026-11-15T00:00:00Z"),
    });
    expect(r7.tier).toBe("7_TO_14_DAYS");
    expect(r7.refundAmountPaise).toBe(150000);

    // 3 days before check-in -> 0%
    const rUnder7 = calculateTieredRefund({
      advancePaidPaise: advance,
      checkInDate: "2026-11-25",
      isPeakSeason: false,
      now: new Date("2026-11-22T00:00:00Z"),
    });
    expect(rUnder7.tier).toBe("UNDER_7_DAYS");
    expect(rUnder7.refundAmountPaise).toBe(0);

    // Peak season -> 0% even 20 days before
    const rPeak = calculateTieredRefund({
      advancePaidPaise: advance,
      checkInDate: "2026-12-25",
      isPeakSeason: true,
      now: new Date("2026-12-01T00:00:00Z"),
    });
    expect(rPeak.tier).toBe("PEAK_NON_REFUNDABLE");
    expect(rPeak.refundAmountPaise).toBe(0);
  });
});
