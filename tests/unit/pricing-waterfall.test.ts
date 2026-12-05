import { describe, expect, it } from "vitest";
import { calculateRoomPricing } from "@/services/pricing";
import {
  calculatePopularityScore,
  calculateWasteLossPaise,
  getTopPopularIdsByCategory,
} from "@/services/inventory";

describe("Dynamic Pricing Waterfall & Inventory Algorithms", () => {
  it("applies weekend rate (Fri/Sat/Sun) and manual discount when not peak blackout", () => {
    // 2026-11-13 is Friday, 2026-11-14 is Saturday, 2026-11-16 is Monday
    const res = calculateRoomPricing({
      baseRatePaise: 200000, // ₹2,000 weekday
      weekendRatePaise: 300000, // ₹3,000 weekend
      extraAdultRatePaise: 0,
      adults: 2,
      checkInDate: "2026-11-13",
      checkOutDate: "2026-11-15", // Fri + Sat = ₹6,000 original
      discountEnabled: true,
      discountPercent: 20, // 20% off -> ₹4,800
    });

    expect(res.originalTotalPaise).toBe(600000);
    expect(res.discountTotalPaise).toBe(120000);
    expect(res.roomTotalPaise).toBe(480000);
    expect(res.advanceAmountPaise).toBe(240000);
  });

  it("blocks discounts on Peak Blackout Dates (Dec 24 - Jan 2)", () => {
    const res = calculateRoomPricing({
      baseRatePaise: 300000,
      extraAdultRatePaise: 0,
      adults: 2,
      checkInDate: "2026-12-25",
      checkOutDate: "2026-12-27",
      discountEnabled: true,
      discountPercent: 25,
    });

    expect(res.discountTotalPaise).toBe(0);
    expect(res.roomTotalPaise).toBe(600000);
  });

  it("ranks Top 3 popular dishes per category using 0.7 * 30d + 0.3 * 90d score", () => {
    expect(calculatePopularityScore(10, 20)).toBe(13);

    const items = [
      { id: "f1", category: "FISH" },
      { id: "f2", category: "FISH" },
      { id: "f3", category: "FISH" },
      { id: "f4", category: "FISH" },
    ];
    const stats = [
      { menuItemId: "f1", unitsSold30d: 10, unitsSold90d: 20 }, // 13
      { menuItemId: "f2", unitsSold30d: 20, unitsSold90d: 30 }, // 23
      { menuItemId: "f3", unitsSold30d: 5, unitsSold90d: 10 }, // 6.5
      { menuItemId: "f4", unitsSold30d: 1, unitsSold90d: 2 }, // 1.3
    ];

    const top = getTopPopularIdsByCategory(items, stats);
    expect(top.has("f2")).toBe(true);
    expect(top.has("f1")).toBe(true);
    expect(top.has("f3")).toBe(true);
    expect(top.has("f4")).toBe(false);
  });

  it("computes waste & home-use margin loss in paise", () => {
    expect(calculateWasteLossPaise(4, 6, 1500)).toBe(15000);
  });
});
