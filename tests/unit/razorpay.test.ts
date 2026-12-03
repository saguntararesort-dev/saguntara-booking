import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { verifyRazorpayWebhookSignature } from "@/services/razorpay";

describe("verifyRazorpayWebhookSignature", () => {
  const secret = "test_webhook_secret_123";
  const body = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_123", order_id: "order_123" } } },
  });

  it("returns true for a valid HMAC-SHA256 signature", () => {
    const signature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    expect(
      verifyRazorpayWebhookSignature({
        rawBody: body,
        signature,
        webhookSecret: secret,
      })
    ).toBe(true);
  });

  it("returns false for a tampered payload", () => {
    const signature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    expect(
      verifyRazorpayWebhookSignature({
        rawBody: body + " ",
        signature,
        webhookSecret: secret,
      })
    ).toBe(false);
  });

  it("returns false safely for wrong-length or missing signatures", () => {
    expect(
      verifyRazorpayWebhookSignature({
        rawBody: body,
        signature: "short_sig",
        webhookSecret: secret,
      })
    ).toBe(false);

    expect(
      verifyRazorpayWebhookSignature({
        rawBody: body,
        signature: null,
        webhookSecret: secret,
      })
    ).toBe(false);
  });
});
