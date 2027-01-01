import { describe, expect, it } from "vitest";
import {
  calculateSplitCheckoutTotals,
  groupItemsByDay,
  serializeCleanInvoice,
} from "@/services/pos";
import { buildUpiPaymentUri } from "@/lib/upi";

describe("Day-Wise Billing & Consolidated Checkout Invoice", () => {
  it("groups food/beverage/extra items chronologically by Day 1, Day 2, Day 3 with accurate subtotals", () => {
    const groups = groupItemsByDay(
      [
        {
          name: "Surmai Fish Thali",
          quantity: 2,
          unitPricePaise: 45000,
          lineTotalPaise: 90000,
          orderDate: "2026-12-19",
        },
        {
          name: "Salad (Small Plate)",
          quantity: 1,
          unitPricePaise: 6000,
          lineTotalPaise: 6000,
          orderDate: "2026-12-17",
        },
        {
          name: "Solkadhi",
          quantity: 2,
          unitPricePaise: 4000,
          lineTotalPaise: 8000,
          orderDate: "2026-12-17",
        },
        {
          name: "Malvani Veg Thali",
          quantity: 1,
          unitPricePaise: 18000,
          lineTotalPaise: 18000,
          orderDate: "2026-12-18",
        },
      ],
      "2026-12-17"
    );

    expect(groups).toHaveLength(3);
    expect(groups[0].dayLabel).toBe("Day 1");
    expect(groups[0].dateIso).toBe("2026-12-17");
    expect(groups[0].dailySubtotalPaise).toBe(14000);

    expect(groups[1].dayLabel).toBe("Day 2");
    expect(groups[1].dateIso).toBe("2026-12-18");
    expect(groups[1].dailySubtotalPaise).toBe(18000);

    expect(groups[2].dayLabel).toBe("Day 3");
    expect(groups[2].dateIso).toBe("2026-12-19");
    expect(groups[2].dailySubtotalPaise).toBe(90000);
  });

  it("serializes consolidated invoice with invoiceNumber, templateId, dayGroups, and roomLines", () => {
    const invoice = serializeCleanInvoice({
      invoiceNumber: "INV-20261217-ABCD",
      templateId: "WARM_KONKAN",
      editedAt: "2026-12-19T10:00:00.000Z",
      bookingCode: "SGT-20261217-ABCD",
      guestName: "Rohan Deshmukh",
      roomLabel: "Room 101 (Room 1)",
      checkInDate: "2026-12-17",
      checkOutDate: "2026-12-20",
      billStatus: "DRAFT",
      roomTotalPaise: 1200000,
      extraChargesPaise: 50000,
      discountPaise: 0,
      advancePaidPaise: 600000,
      roomLines: [
        {
          roomNumber: "101",
          roomName: "Room 1",
          selectedMode: "AC",
          nights: 3,
          nightlyRatePaise: 180000,
          totalPaise: 540000,
        },
        {
          roomNumber: "102",
          roomName: "Room 2",
          selectedMode: "AC",
          nights: 3,
          nightlyRatePaise: 220000,
          totalPaise: 660000,
        },
      ],
      items: [
        {
          itemName: "Malvani Chicken Thali",
          quantity: 2,
          unitPricePaise: 28000,
          orderDate: "2026-12-17",
          purchase_price_paise: 12000,
        },
      ],
    });

    expect(invoice.invoiceNumber).toBe("INV-20261217-ABCD");
    expect(invoice.templateId).toBe("WARM_KONKAN");
    expect(invoice.dayGroups).toHaveLength(1);
    expect(invoice.roomLines).toHaveLength(2);
    expect(invoice.foodTotalPaise).toBe(56000);
    expect(invoice.baseBalanceDuePaise).toBe(706000);
    expect(JSON.stringify(invoice)).not.toContain("purchase_price_paise");
  });

  it("computes prorated partial early checkout totals for departing rooms + assigned/shared food", () => {
    const split = calculateSplitCheckoutTotals({
      departingRooms: [
        { nightlyRatePaise: 220000, checkInDate: "2026-12-17" },
      ],
      actualCheckOutDate: "2026-12-18",
      assignedFoodTotalPaise: 45000,
      sharedFoodSplitPaise: 10000,
    });

    expect(split.actualNights).toBe(1);
    expect(split.departingRoomTotalPaise).toBe(220000);
    expect(split.departingFoodTotalPaise).toBe(55000);
    expect(split.departingGrandTotalPaise).toBe(275000);
  });

  it("builds a valid dynamic UPI payment URI for the exact balance due", () => {
    const uri = buildUpiPaymentUri({
      upiId: "abhivengurlekar3357@okicici",
      payeeName: "Saguntara Beach Homestay",
      amountPaise: 893550,
      transactionNote: "Bill INV-2026-042",
    });
    expect(uri).toContain("upi://pay?");
    expect(uri).toContain("pa=abhivengurlekar3357%40okicici");
    expect(uri).toContain("pn=Saguntara+Beach+Homestay");
    expect(uri).toContain("am=8935.50");
    expect(uri).toContain("cu=INR");
    expect(
      buildUpiPaymentUri({
        upiId: "abhivengurlekar3357@okicici",
        amountPaise: 0,
      })
    ).toBeNull();
  });

  it("labels out-of-range dates cleanly and consolidates duplicate rows per day", () => {
    const groups = groupItemsByDay(
      [
        {
          name: "Surmai Thali",
          quantity: 1,
          unitPricePaise: 45000,
          lineTotalPaise: 45000,
          orderDate: "2022-12-27",
        },
        {
          name: "Solkadhi",
          quantity: 2,
          unitPricePaise: 5000,
          lineTotalPaise: 10000,
          orderDate: "2026-12-27",
        },
        {
          name: "Solkadhi",
          quantity: 2,
          unitPricePaise: 5000,
          lineTotalPaise: 10000,
          orderDate: "2026-12-27",
        },
      ],
      "2026-12-27",
      "2026-12-30"
    );

    expect(groups).toHaveLength(2);
    expect(groups[0].dayLabel).toBe("Out-of-Range Date");
    expect(groups[1].dayLabel).toBe("Day 1");
    expect(groups[1].items).toHaveLength(1);
    expect(groups[1].items[0].quantity).toBe(4);
    expect(groups[1].dailySubtotalPaise).toBe(20000);
  });
});
