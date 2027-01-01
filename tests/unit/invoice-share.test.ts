import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildInvoiceSharePath,
  createInvoiceShareSignature,
  verifyInvoiceShareSignature,
} from "@/lib/invoice-link";
import { formatFormalWhatsAppBillMessage } from "@/lib/invoice-whatsapp";

describe("invoice share link signing", () => {
  const originalSecret = process.env.INVOICE_LINK_SECRET;

  beforeEach(() => {
    process.env.INVOICE_LINK_SECRET = "test-invoice-signing-secret-123";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.INVOICE_LINK_SECRET;
    } else {
      process.env.INVOICE_LINK_SECRET = originalSecret;
    }
  });

  it("signs and verifies a valid bookingId", () => {
    const id = "9811ae49-51fc-4b7f-89ee-237d37ab685a";
    const sig = createInvoiceShareSignature(id);
    expect(sig).toBeTruthy();
    expect(verifyInvoiceShareSignature(id, sig)).toBe(true);
    expect(buildInvoiceSharePath(id)).toBe(
      `/invoice/${encodeURIComponent(id)}?sig=${encodeURIComponent(sig!)}`
    );
  });

  it("rejects tampered, missing, or mismatched signatures", () => {
    const id = "9811ae49-51fc-4b7f-89ee-237d37ab685a";
    const sig = createInvoiceShareSignature(id)!;
    expect(verifyInvoiceShareSignature(id, undefined)).toBe(false);
    expect(verifyInvoiceShareSignature(id, "")).toBe(false);
    expect(verifyInvoiceShareSignature(id, sig.slice(0, -2) + "xx")).toBe(
      false
    );
    expect(verifyInvoiceShareSignature("other-booking-id", sig)).toBe(false);
  });
});

describe("formatFormalWhatsAppBillMessage", () => {
  it("formats a formal bill message with UPI link and PDF link when balance is due", () => {
    const msg = formatFormalWhatsAppBillMessage({
      greeting: "Namaste",
      guestName: "Rahul Deshmukh",
      bookingCode: "SGT-20261214-042",
      invoiceNumber: "INV-2026-042",
      roomSummary: "Room 101 (Sea Facing AC)",
      checkInDate: "2026-12-14",
      checkOutDate: "2026-12-17",
      roomTotalPaise: 750000,
      foodAndExtrasPaise: 195000,
      discountPaise: 0,
      advancePaidPaise: 350000,
      balanceDuePaise: 595000,
      upiId: "abhivengurlekar3357@okicici",
      upiPayeeName: "Saguntara Beach Homestay",
      pdfInvoiceUrl: "https://saguntara-homestay.vercel.app/invoice/123?sig=abc",
    });

    expect(msg).toContain("*Saguntara Beach Homestay*");
    expect(msg).toContain("Namaste Rahul Deshmukh");
    expect(msg).toContain("14/12/2026 to 17/12/2026");
    expect(msg).toContain("Advance Paid: -₹3,500");
    expect(msg).toContain("*Final Balance Due: ₹5,950*");
    expect(msg).toContain("abhivengurlekar3357@okicici");
    expect(msg).toContain("upi://pay?");
    expect(msg).toContain("am=5950.00");
    expect(msg).toContain(
      "https://saguntara-homestay.vercel.app/invoice/123?sig=abc"
    );
  });

  it("omits UPI payment section when paid in full", () => {
    const msg = formatFormalWhatsAppBillMessage({
      guestName: "Pooja Pardesi",
      bookingCode: "SGT-20261224-12B3",
      roomSummary: "Room 101",
      checkInDate: "2026-12-24",
      checkOutDate: "2026-12-26",
      roomTotalPaise: 400000,
      foodAndExtrasPaise: 0,
      discountPaise: 0,
      advancePaidPaise: 400000,
      balanceDuePaise: 0,
      pdfInvoiceUrl: "https://saguntara-homestay.vercel.app/invoice/456?sig=xyz",
    });

    expect(msg).toContain("PAID IN FULL");
    expect(msg).not.toContain("upi://pay?");
    expect(msg).toContain(
      "https://saguntara-homestay.vercel.app/invoice/456?sig=xyz"
    );
  });
});
