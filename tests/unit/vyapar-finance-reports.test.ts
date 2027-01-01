import { describe, expect, it } from "vitest";
import {
  allocateProfitToBuckets,
  computeVyaparFinanceReport,
  DEFAULT_PROFIT_BUCKETS,
} from "@/services/finance-reports";

describe("Vyapar Finance Reports, Vendor Udhari & Smart Profit Buckets", () => {
  it("reconciles category revenue to Total Net Billed and separates Advance Liability from True Cash Profit", () => {
    const report = computeVyaparFinanceReport({
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      todayIso: "2026-12-20",
      bookings: [
        {
          id: "b1",
          booking_code: "SGT-1",
          customer_id: "c1",
          guest_name: "Abhay Shelar",
          guest_phone: "8806505353",
          check_in_date: "2026-12-18",
          check_out_date: "2026-12-20",
          status: "CHECKED_IN",
          room_total_paise: 500000,
          food_total_paise: 120000,
          extra_charges_paise: 0,
          discount_paise: 50000,
          advance_paid_paise: 200000,
          final_balance_paise: 370000,
          bill_status: "DRAFT",
        },
        {
          id: "b2",
          booking_code: "SGT-2",
          customer_id: "c2",
          guest_name: "Future Guest",
          guest_phone: "9876543210",
          check_in_date: "2026-12-28",
          check_out_date: "2026-12-30",
          status: "CONFIRMED",
          room_total_paise: 600000,
          food_total_paise: 0,
          extra_charges_paise: 0,
          discount_paise: 0,
          advance_paid_paise: 300000,
          final_balance_paise: 300000,
          bill_status: "DRAFT",
        },
      ],
      bookingRooms: [
        {
          id: "br1",
          booking_id: "b1",
          room_id: "r1",
          room_number: "101",
          room_name: "Sea-Facing AC",
          check_in_date: "2026-12-18",
          check_out_date: "2026-12-20",
          nightly_rate_paise: 250000,
          gross_amount_paise: 500000,
          discount_amount_paise: 50000,
          net_amount_paise: 450000,
        },
        {
          id: "br2",
          booking_id: "b2",
          room_id: "r2",
          room_number: "102",
          room_name: "Deluxe AC",
          check_in_date: "2026-12-28",
          check_out_date: "2026-12-30",
          nightly_rate_paise: 300000,
          gross_amount_paise: 600000,
          discount_amount_paise: 0,
          net_amount_paise: 600000,
        },
      ],
      foodOrders: [
        {
          id: "f1",
          booking_id: "b1",
          item_name_snapshot: "Surmai Thali",
          quantity: 2,
          unit_price_paise: 45000,
          total_price_paise: 90000,
          gross_amount_paise: 90000,
          discount_amount_paise: 0,
          net_amount_paise: 90000,
          is_cooking_service: false,
          order_date: "2026-12-18",
          created_at: "2026-12-18T10:00:00Z",
          item_type: "IN_HOUSE",
          cuisine_type: "MALVANI_AUTHENTIC",
          unit: "THALI",
          item_code: "FD-STH-01",
        },
        {
          id: "f2",
          booking_id: "b1",
          item_name_snapshot: "Solkadhi",
          quantity: 2,
          unit_price_paise: 5000,
          total_price_paise: 10000,
          is_cooking_service: false,
          order_date: "2026-12-18",
          created_at: "2026-12-18T10:00:00Z",
          cuisine_type: "BEVERAGE",
          unit: "GLASS",
          item_code: "BV-SOL-01",
        },
        {
          id: "f3",
          booking_id: "b1",
          item_name_snapshot: "Guest Fish Cooking",
          quantity: 1,
          unit_price_paise: 20000,
          total_price_paise: 20000,
          is_cooking_service: true,
          order_date: "2026-12-19",
          created_at: "2026-12-19T12:00:00Z",
        },
      ],
      expenses: [
        {
          id: "e1",
          category: "SEAFOOD",
          description: "Surmai purchase",
          amount_paise: 60000,
          expense_date: "2026-12-18",
          vendor_name: "Malvan Fish Market",
          payment_status: "PAID",
        },
        {
          id: "e2",
          category: "GROCERY",
          description: "Kirana credit",
          amount_paise: 40000,
          expense_date: "2026-12-19",
          vendor_name: "Laxmi Kirana",
          payment_status: "UDHARI_PENDING",
        },
      ],
    });

    expect(report.kpis.netRoomRevenuePaise).toBe(1050000);
    expect(report.kpis.malvaniFoodPaise).toBe(90000);
    expect(report.kpis.beveragesPaise).toBe(10000);
    expect(report.kpis.perKgCookingPaise).toBe(20000);
    expect(report.kpis.reconciliationDeltaPaise).toBe(0);
    // Future booking advance (300000) is tracked as liability, NOT in collected cash or profit
    expect(report.kpis.advanceLiabilityPaise).toBe(300000);
    expect(report.kpis.collectedCashPaise).toBe(200000);
    // Total expenses include both PAID (60000) and UDHARI_PENDING (40000)
    expect(report.kpis.totalExpensesPaise).toBe(100000);
    expect(report.kpis.totalUdhariPendingPaise).toBe(40000);
    expect(report.kpis.trueCashProfitPaise).toBe(100000);
  });

  it("allocates True Net Cash Available across Smart Profit Buckets in priority order", () => {
    const alloc = allocateProfitToBuckets(2500000, DEFAULT_PROFIT_BUCKETS, {
      "default-home-loan": 0,
    });
    // Home Loan EMI (1250000) -> Bajaj EMI (800000) -> Child LIC (83400) -> Alto Fuel (300000) -> remaining 66600 to Vendor Buffer
    expect(alloc.allocations[0].recommendedTransferPaise).toBe(1250000);
    expect(alloc.allocations[1].recommendedTransferPaise).toBe(800000);
    expect(alloc.allocations[2].recommendedTransferPaise).toBe(83400);
    expect(alloc.allocations[3].recommendedTransferPaise).toBe(300000);
    expect(alloc.allocations[4].recommendedTransferPaise).toBe(66600);
    expect(alloc.remainingSpendableCashPaise).toBe(0);
  });

  it("excludes food orders belonging to deleted/cancelled bookings from all revenue reports", () => {
    const report = computeVyaparFinanceReport({
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      todayIso: "2026-12-20",
      bookings: [
        {
          id: "b-cancelled",
          booking_code: "SGT-DEL",
          guest_name: "Deleted Guest",
          guest_phone: "9999999999",
          check_in_date: "2026-12-18",
          check_out_date: "2026-12-19",
          status: "CANCELLED",
          room_total_paise: 250000,
          food_total_paise: 90000,
          extra_charges_paise: 0,
          discount_paise: 0,
          advance_paid_paise: 0,
          final_balance_paise: 340000,
          bill_status: "DRAFT",
        },
      ],
      bookingRooms: [],
      foodOrders: [
        {
          id: "f-deleted-1",
          booking_id: "b-cancelled",
          item_name_snapshot: "Surmai Thali",
          quantity: 2,
          unit_price_paise: 45000,
          total_price_paise: 90000,
          is_cooking_service: false,
          order_date: "2026-12-18",
          created_at: "2026-12-18T10:00:00Z",
        },
        {
          id: "f-archived-orphan",
          booking_id: "b-archived-not-in-list",
          item_name_snapshot: "Pomfret Thali",
          quantity: 1,
          unit_price_paise: 48000,
          total_price_paise: 48000,
          is_cooking_service: false,
          order_date: "2026-12-18",
          created_at: "2026-12-18T11:00:00Z",
        },
      ],
      expenses: [],
    });

    expect(report.kpis.netFoodRevenuePaise).toBe(0);
    expect(report.kpis.totalNetBilledPaise).toBe(0);
    expect(report.productReport).toHaveLength(0);
    expect(report.stackedSeries).toHaveLength(0);
  });

  it("allocates invoice-level discounts proportionally across rooms in multi-room bookings without double-counting", () => {
    const report = computeVyaparFinanceReport({
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      todayIso: "2026-12-31",
      bookings: [
        {
          id: "b-multi",
          booking_code: "SGT-MULTI",
          guest_name: "Group Party",
          guest_phone: "9876500001",
          check_in_date: "2026-12-10",
          check_out_date: "2026-12-12",
          status: "CHECKED_OUT",
          room_total_paise: 1000000, // ₹10,000 total (₹4,000 + ₹6,000)
          food_total_paise: 0,
          extra_charges_paise: 0,
          discount_paise: 100000, // ₹1,000 invoice-level discount
          advance_paid_paise: 500000,
          final_balance_paise: 0,
          bill_status: "FINALIZED",
        },
        {
          id: "b-single",
          booking_code: "SGT-SINGLE",
          guest_name: "Solo Party",
          guest_phone: "9876500002",
          check_in_date: "2026-12-15",
          check_out_date: "2026-12-16",
          status: "CHECKED_OUT",
          room_total_paise: 300000, // ₹3,000
          food_total_paise: 0,
          extra_charges_paise: 0,
          discount_paise: 30000, // ₹300 invoice-level discount
          advance_paid_paise: 0,
          final_balance_paise: 0,
          bill_status: "FINALIZED",
        },
      ],
      bookingRooms: [
        {
          id: "br-m1",
          booking_id: "b-multi",
          room_id: "r-101",
          room_number: "101",
          room_name: "Sea Facing AC",
          check_in_date: "2026-12-10",
          check_out_date: "2026-12-12",
          nightly_rate_paise: 200000, // ₹4,000 gross (40%)
          discount_amount_paise: 0,
        },
        {
          id: "br-m2",
          booking_id: "b-multi",
          room_id: "r-102",
          room_number: "102",
          room_name: "Deluxe AC",
          check_in_date: "2026-12-10",
          check_out_date: "2026-12-12",
          nightly_rate_paise: 300000, // ₹6,000 gross (60%)
          discount_amount_paise: 0,
        },
        {
          id: "br-s1",
          booking_id: "b-single",
          room_id: "r-103",
          room_number: "103",
          room_name: "Standard",
          check_in_date: "2026-12-15",
          check_out_date: "2026-12-16",
          nightly_rate_paise: 300000, // ₹3,000 gross (100%)
          discount_amount_paise: 0,
        },
      ],
      foodOrders: [],
      expenses: [],
    });

    expect(report.kpis.grossRoomTariffPaise).toBe(1300000);
    expect(report.kpis.roomDiscountPaise).toBe(130000);
    expect(report.kpis.netRoomRevenuePaise).toBe(1170000);

    const r101 = report.discountAudit.find((r) => r.roomNumber === "101");
    const r102 = report.discountAudit.find((r) => r.roomNumber === "102");
    const r103 = report.discountAudit.find((r) => r.roomNumber === "103");

    expect(r101?.discountPaise).toBe(40000); // 40% of ₹1,000
    expect(r101?.netPaise).toBe(360000);
    expect(r102?.discountPaise).toBe(60000); // 60% of ₹1,000
    expect(r102?.netPaise).toBe(540000);
    expect(r103?.discountPaise).toBe(30000); // 100% of ₹300
    expect(r103?.netPaise).toBe(270000);
  });
});
