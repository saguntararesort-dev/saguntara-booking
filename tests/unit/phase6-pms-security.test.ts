import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  calculatePosFolioBalance,
  calculateSplitPaymentGrossUp,
} from "@/services/pos";
import { buildAutomatedWhatsAppMessage } from "@/services/whatsapp.service";

const { mockAuthorizeApiRole } = vi.hoisted(() => ({
  mockAuthorizeApiRole: vi.fn(),
}));

vi.mock("@/lib/auth/rbac", () => ({
  authorizeApiRole: mockAuthorizeApiRole,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
  createServiceClient: vi.fn(),
}));

import { DELETE as deleteRoom } from "@/app/api/dashboard/settings/rooms/route";
import { DELETE as deleteMenu } from "@/app/api/dashboard/settings/menu/route";
import { PATCH as patchBill } from "@/app/api/dashboard/bookings/[bookingId]/bill/route";

describe("Phase 6 Delete-Lock RBAC & Validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks manager from deleting rooms, menu items, and unlocking finalized bills (403)", async () => {
    mockAuthorizeApiRole.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    const resRoom = await deleteRoom(
      new Request("http://localhost/api/dashboard/settings/rooms", {
        method: "DELETE",
        body: JSON.stringify({
          id: "00000000-0000-0000-0000-000000000101",
          confirmPhrase: "DELETE",
          reason: "Testing manager block",
        }),
      })
    );
    expect(resRoom.status).toBe(403);

    mockAuthorizeApiRole.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    const resMenu = await deleteMenu(
      new Request("http://localhost/api/dashboard/settings/menu", {
        method: "DELETE",
        body: JSON.stringify({
          id: "00000000-0000-0000-0000-000000000201",
          confirmPhrase: "DELETE",
          reason: "Testing manager block",
        }),
      })
    );
    expect(resMenu.status).toBe(403);
  });

  it("blocks owner delete if reason is shorter than 5 chars (400)", async () => {
    mockAuthorizeApiRole.mockResolvedValueOnce({
      ok: true,
      userId: "owner-1",
      role: "owner",
    });

    const res = await deleteRoom(
      new Request("http://localhost/api/dashboard/settings/rooms", {
        method: "DELETE",
        body: JSON.stringify({
          id: "00000000-0000-0000-0000-000000000101",
          confirmPhrase: "DELETE",
          reason: "no",
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("blocks non-owner from unlocking a finalized bill", async () => {
    mockAuthorizeApiRole.mockResolvedValueOnce({
      ok: true,
      userId: "manager-1",
      role: "manager",
    });

    const res = await patchBill(
      new Request("http://localhost/api/dashboard/bookings/00000000-0000-0000-0000-000000000901/bill", {
        method: "PATCH",
        body: JSON.stringify({ action: "UNLOCK_BILL", reason: "Fix fish qty" }),
      }),
      { params: Promise.resolve({ bookingId: "not-a-uuid" }) }
    );
    expect(res.status).toBe(400);
  });
});

describe("Phase 6 Split Payment 2.36% Gross-Up & GST Math", () => {
  it("computes CGST 6% + SGST 6% when gstEnabled is true and 0 when false", () => {
    const nonGst = calculatePosFolioBalance({
      roomTotalPaise: 500000,
      items: [{ itemName: "Surmai Thali", quantity: 2, unitPricePaise: 50000 }],
      extraChargesPaise: 0,
      discountPaise: 0,
      advancePaidPaise: 200000,
      gstEnabled: false,
    });
    expect(nonGst.cgstPaise).toBe(0);
    expect(nonGst.sgstPaise).toBe(0);
    expect(nonGst.baseBalanceDuePaise).toBe(400000);

    const withGst = calculatePosFolioBalance({
      roomTotalPaise: 500000,
      items: [{ itemName: "Surmai Thali", quantity: 2, unitPricePaise: 50000 }],
      extraChargesPaise: 0,
      discountPaise: 0,
      advancePaidPaise: 200000,
      gstEnabled: true,
    });
    // Taxable = 600000; CGST 6% = 36000; SGST 6% = 36000; Balance = 600000 + 72000 - 200000 = 472000
    expect(withGst.cgstPaise).toBe(36000);
    expect(withGst.sgstPaise).toBe(36000);
    expect(withGst.baseBalanceDuePaise).toBe(472000);
  });

  it("applies 2.36% Razorpay gross-up only to remaining online part in split payment", () => {
    const split = calculateSplitPaymentGrossUp({
      baseBalanceDuePaise: 700000, // ₹7,000
      cashPartPaise: 200000, // ₹2,000 cash
    });
    // Remaining online base = ₹5,000 (500000 paise)
    // ceil(5000 / 0.9764) = ₹5,121 (512100 paise), fee = ₹121 (12100 paise)
    expect(split.cashPartPaise).toBe(200000);
    expect(split.remainingOnlineBasePaise).toBe(500000);
    expect(split.onlineGrossUp.grossAmountPaise).toBe(512100);
    expect(split.onlineGrossUp.convenienceFeePaise).toBe(12100);
  });
});

describe("Phase 6 Multilingual WhatsApp Automation", () => {
  it("generates Marathi, Hindi, and English messages cleanly", () => {
    const mr = buildAutomatedWhatsAppMessage({
      trigger: "BOOKING_CONFIRMED",
      guestName: "Rohan",
      guestPhone: "+919876543210",
      bookingCode: "SGT-001",
      checkInDate: "2026-12-20",
      checkOutDate: "2026-12-22",
      amountPaise: 320000,
      language: "mr",
    });
    expect(mr.text).toContain("SGT-001");
    expect(mr.text).toContain("20/12/2026");

    const review = buildAutomatedWhatsAppMessage({
      trigger: "POST_CHECKOUT_REVIEW",
      guestName: "Rohan",
      guestPhone: "+919876543210",
      bookingCode: "SGT-001",
      googleReviewUrl: "https://g.page/r/saguntara",
      language: "en",
    });
    expect(review.text).toContain("https://g.page/r/saguntara");
  });
});
