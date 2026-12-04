import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/webhooks/razorpay/route";

vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: vi.fn(),
}));

describe("POST /api/webhooks/razorpay", () => {
  it("returns 400 when x-razorpay-signature is invalid", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "super_secret_key";

    const req = new Request("http://localhost:3000/api/webhooks/razorpay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "invalid_signature_value",
      },
      body: JSON.stringify({ event: "payment.captured" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/Invalid Razorpay webhook signature/i);
  });

  it("returns 400 when x-razorpay-signature header is missing", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "super_secret_key";

    const req = new Request("http://localhost:3000/api/webhooks/razorpay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "payment.captured" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
