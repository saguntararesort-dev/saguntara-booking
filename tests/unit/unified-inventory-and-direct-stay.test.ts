import { describe, expect, it } from "vitest";
import {
  createMenuItemSchema,
  createRoomSchema,
  toggleMenuItemSchema,
  updateRoomSchema,
} from "@/lib/validations/settings";
import { walkInBookingSchema } from "@/lib/validations/dashboard";

describe("Unified Inventory & Direct Walk-In Validations", () => {
  const validUuid = "11111111-1111-4111-8111-111111111111";

  it("validates unified room creation with itemCode, roomCategory, and defaultAcMode", () => {
    const parsed = createRoomSchema.safeParse({
      homestayId: validUuid,
      itemCode: "RM-101",
      name: "Room 1",
      roomNumber: "101",
      category: "AC",
      roomCategory: "Standard",
      defaultAcMode: "NON_AC",
      baseRatePaise: 180000,
      allowAcSwitch: true,
      nonAcRatePaise: 120000,
      maxAdults: 3,
      maxChildren: 2,
      searchKeywords: "room1, r1, 101, stay",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.roomCategory).toBe("Standard");
      expect(parsed.data.defaultAcMode).toBe("NON_AC");
    }
  });

  it("validates inline room rate & mode update", () => {
    const parsed = updateRoomSchema.safeParse({
      roomId: validUuid,
      baseRatePaise: 220000,
      nonAcRatePaise: 150000,
      defaultAcMode: "AC",
      isActive: true,
    });
    expect(parsed.success).toBe(true);
  });

  it("validates food & beverage catalog items with THALI/GLASS units and manualPriceOnBill", () => {
    const thali = createMenuItemSchema.safeParse({
      homestayId: validUuid,
      itemCode: "FD-STH-01",
      nameEn: "Surmai Fish Thali",
      nameHi: "सुरमई फिश थाली",
      nameMr: "सुरमई फिश थाळी",
      category: "FISH",
      unit: "THALI",
      piecesOrPortion: "Full Thali",
      pricePaise: 45000,
      manualPriceOnBill: false,
      searchKeywords: "surmai, fish, thali, sth",
    });
    expect(thali.success).toBe(true);

    const coldDrink = createMenuItemSchema.safeParse({
      homestayId: validUuid,
      itemCode: "BV-CD-01",
      nameEn: "Cold Drink",
      nameHi: "Cold Drink",
      nameMr: "Cold Drink",
      category: "VEG",
      itemType: "RETAIL",
      cuisineType: "BEVERAGE",
      unit: "BOTTLE",
      pricePaise: 0,
      manualPriceOnBill: true,
      searchKeywords: "cold, drink, cd, soda, thanda, bev",
    });
    expect(coldDrink.success).toBe(true);

    const inlinePatch = toggleMenuItemSchema.safeParse({
      menuItemId: validUuid,
      pricePaise: 2500,
      isAvailable: true,
    });
    expect(inlinePatch.success).toBe(true);
  });

  it("validates DIRECT_WALK_IN vs ADVANCE bookingType with per-room AC/Non-AC modes", () => {
    const directWalkIn = walkInBookingSchema.safeParse({
      roomIds: [validUuid],
      roomModes: { [validUuid]: "NON_AC" },
      checkInDate: "2026-12-17",
      checkOutDate: "2026-12-19",
      adults: 2,
      children: 1,
      guestName: "Suresh Kulkarni",
      guestPhone: "9876543210",
      source: "WALK_IN",
      bookingType: "DIRECT_WALK_IN",
      collectHalfAdvance: false,
    });
    expect(directWalkIn.success).toBe(true);
  });
});
