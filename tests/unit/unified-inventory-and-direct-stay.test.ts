import { describe, expect, it } from "vitest";
import {
  createMenuItemSchema,
  createRoomSchema,
  deleteLockSchema,
  toggleMenuItemSchema,
  updateRoomSchema,
} from "@/lib/validations/settings";
import { editBookingSchema, walkInBookingSchema } from "@/lib/validations/dashboard";
import {
  buildFoodAutoFill,
  buildRoomAutoFill,
  nextIncrementedCode,
} from "@/lib/inventory-autofill";
import { formatDateDDMMYYYY, parseDDMMYYYYToISO } from "@/lib/date";
import { additionalMenuItems } from "@/lib/seed/additional-menu-items";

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

  it("auto-fills room SKU, name, and keywords from room number", () => {
    const auto = buildRoomAutoFill("104");
    expect(auto.itemCode).toBe("RM-104");
    expect(auto.name).toBe("Room 104");
    expect(auto.searchKeywords).toBe("room104, 104, r104");
  });

  it("auto-generates food SKU with collision avoidance and baseline keywords", () => {
    const first = buildFoodAutoFill("Surmai Thali", "FOOD", []);
    expect(first.itemCode).toBe("FD-SUR-01");
    expect(first.searchKeywords).toBe("surmai, thali");

    const second = buildFoodAutoFill("Surmai Fry", "FOOD", ["FD-SUR-01"]);
    expect(second.itemCode).toBe("FD-SUR-02");
  });

  it("increments SKU or Room # cleanly on duplicate and validates deleteLockSchema modes", () => {
    expect(nextIncrementedCode("RM-103", ["RM-101", "RM-102", "RM-103"])).toBe("RM-104");
    expect(nextIncrementedCode("FD-SLD-01", ["FD-SLD-01", "FD-SLD-02"])).toBe("FD-SLD-03");

    const archiveDel = deleteLockSchema.safeParse({
      id: validUuid,
      confirmPhrase: "DELETE",
      reason: "Discontinued seasonal dish",
      mode: "ARCHIVE",
    });
    expect(archiveDel.success).toBe(true);
  });

  it("validates 3-way paymentAction options in walkInBookingSchema", () => {
    const razorpayLink = walkInBookingSchema.safeParse({
      roomIds: [validUuid],
      checkInDate: "2026-12-17",
      checkOutDate: "2026-12-19",
      adults: 2,
      children: 0,
      guestName: "Meera Joshi",
      guestPhone: "9876543210",
      source: "PHONE",
      paymentAction: "RAZORPAY_LINK",
    });
    expect(razorpayLink.success).toBe(true);

    const paidNow = walkInBookingSchema.safeParse({
      roomIds: [validUuid],
      checkInDate: "2026-12-17",
      checkOutDate: "2026-12-19",
      adults: 2,
      children: 0,
      guestName: "Meera Joshi",
      guestPhone: "9876543210",
      source: "WALK_IN",
      paymentAction: "PAID_NOW",
      manualPaymentMode: "UPI_QR",
      manualAdvancePaise: 180000,
    });
    expect(paidNow.success).toBe(true);
  });

  it("formats and parses DD/MM/YYYY dates strictly", () => {
    expect(formatDateDDMMYYYY("2026-12-17")).toBe("17/12/2026");
    expect(parseDDMMYYYYToISO("17/12/2026")).toBe("2026-12-17");
    expect(parseDDMMYYYYToISO("29/02/2024")).toBe("2024-02-29");
    expect(parseDDMMYYYYToISO("31/02/2026")).toBeNull();
    expect(parseDDMMYYYYToISO("12-17-2026")).toBeNull();
  });

  it("validates room capacity, extra bed, visibility, and menu imageUrl fields", () => {
    const room = createRoomSchema.safeParse({
      homestayId: validUuid,
      name: "Room 1",
      roomNumber: "101",
      category: "AC",
      baseRatePaise: 180000,
      baseCapacity: 2,
      maxCapacity: 3,
      extraBedAllowed: true,
      extraBedRate: 500,
      showOnBookingPage: true,
      imageUrl: "https://example.com/room-101.jpg",
      maxAdults: 3,
      maxChildren: 2,
    });
    expect(room.success).toBe(true);

    const roomWithoutImage = createRoomSchema.safeParse({
      homestayId: validUuid,
      itemCode: "RM-109",
      name: "mountain view family room",
      roomNumber: "109",
      category: "NON_AC",
      roomCategory: "Family",
      defaultAcMode: "NON_AC",
      maxAdults: 5,
      maxChildren: 2,
      baseRatePaise: 250000,
      allowAcSwitch: true,
      nonAcRatePaise: 250000,
      extraAdultRatePaise: 50000,
      baseCapacity: 5,
      maxCapacity: 6,
      extraBedAllowed: true,
      extraBedRate: 500,
      showOnBookingPage: true,
      imageUrl: null,
      bedType: "QUEEN",
      description: "1 Double Bed, 1 queen bed 2 extra bed",
      searchKeywords: "room109, 109, r109",
    });
    expect(roomWithoutImage.success).toBe(true);

    const menuPatch = toggleMenuItemSchema.safeParse({
      menuItemId: validUuid,
      showOnBookingPage: false,
      imageUrl: "data:image/webp;base64,UklGRh4AAABXRUJQVlA4",
    });
    expect(menuPatch.success).toBe(true);
  });

  it("validates all 24 additionalMenuItems without colliding with existing codes", () => {
    expect(additionalMenuItems).toHaveLength(24);
    const existingCodes = new Set([
      "FD-CTH-01",
      "FD-VTH-01",
      "FD-SLD-L",
      "FD-SLD-S",
      "FD-STH-01",
    ]);
    const seenCodes = new Set<string>();

    for (const item of additionalMenuItems) {
      expect(existingCodes.has(item.code)).toBe(false);
      expect(seenCodes.has(item.code)).toBe(false);
      seenCodes.add(item.code);

      const normalizedUnit =
        item.unit === "Full Thali" ? "THALI" : item.unit.toUpperCase();
      const parsed = createMenuItemSchema.safeParse({
        homestayId: validUuid,
        itemCode: item.code,
        nameEn: item.name,
        nameHi: item.name,
        nameMr: item.name,
        category: item.isVeg ? "VEG" : "FISH",
        pricePaise: item.rate * 100,
        itemType: item.category === "BEVERAGES" ? "RETAIL" : "IN_HOUSE",
        cuisineType: item.category === "BEVERAGES" ? "BEVERAGE" : "MALVANI_AUTHENTIC",
        unit: normalizedUnit,
        searchKeywords: item.keywords,
        showOnBookingSite: item.showOnBookingPage,
        showOnBookingPage: item.showOnBookingPage,
      });
      expect(parsed.success).toBe(true);
    }
  });

  it("validates editBookingSchema for guest, phone, dates, roomIds, and advancePaidPaise", () => {
    const valid = editBookingSchema.safeParse({
      guestName: "Abhay Shelar",
      guestPhone: "8806505353",
      checkInDate: "2027-01-01",
      checkOutDate: "2027-01-04",
      roomIds: [validUuid],
      advancePaidPaise: 150000,
      editReason: "Adjusted advance and assigned room",
    });
    expect(valid.success).toBe(true);

    const badDates = editBookingSchema.safeParse({
      guestName: "Abhay Shelar",
      guestPhone: "8806505353",
      checkInDate: "2027-01-04",
      checkOutDate: "2027-01-01",
      roomIds: [validUuid],
      advancePaidPaise: 150000,
    });
    expect(badDates.success).toBe(false);

    const negativeAdvance = editBookingSchema.safeParse({
      guestName: "Abhay Shelar",
      guestPhone: "8806505353",
      checkInDate: "2027-01-01",
      checkOutDate: "2027-01-04",
      roomIds: [validUuid],
      advancePaidPaise: -100,
    });
    expect(negativeAdvance.success).toBe(false);
  });

  it("validates multi-duration per-room dates and customerId in walkInBookingSchema", () => {
    const secondRoomId = "22222222-2222-4222-8222-222222222222";
    const customerId = "33333333-3333-4333-8333-333333333333";
    const parsed = walkInBookingSchema.safeParse({
      customerId,
      roomIds: [validUuid, secondRoomId],
      roomDates: {
        [validUuid]: { checkInDate: "2026-12-18", checkOutDate: "2026-12-22" },
        [secondRoomId]: { checkInDate: "2026-12-18", checkOutDate: "2026-12-20" },
      },
      checkInDate: "2026-12-18",
      checkOutDate: "2026-12-22",
      adults: 4,
      children: 1,
      guestName: "Yogesh Paradkar",
      guestPhone: "+91 90046 51019",
      source: "WALK_IN",
      paymentAction: "WALK_IN_DIRECT",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.guestPhone).toBe("9004651019");
      expect(parsed.data.customerId).toBe(customerId);
    }
  });
});
