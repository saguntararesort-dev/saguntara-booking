import crypto from "crypto";
import Razorpay from "razorpay";

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string | null;
  webhookSecret: string;
}): boolean {
  const { rawBody, signature, webhookSecret } = params;
  if (!signature || !webhookSecret) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  const actualBuffer = Buffer.from(signature.trim(), "utf8");

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

export async function createRazorpayAdvanceOrder(params: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string }> {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Missing Razorpay API credentials");
  }

  const client = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  const order = await client.orders.create({
    amount: params.amountPaise,
    currency: "INR",
    receipt: params.receipt,
    notes: params.notes,
  });

  return {
    id: order.id,
    amount: Number(order.amount),
    currency: order.currency,
  };
}

export async function createRazorpayRefund(params: {
  paymentId: string;
  amountPaise: number;
  notes?: Record<string, string>;
}): Promise<{ id: string; status: string }> {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Missing Razorpay API credentials");
  }

  const client = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  const refund = await client.payments.refund(params.paymentId, {
    amount: params.amountPaise,
    notes: params.notes,
  });

  return {
    id: refund.id,
    status: refund.status ?? "pending",
  };
}

export async function createRazorpayPaymentLink(params: {
  amountPaise: number;
  description: string;
  customerName: string;
  customerPhone: string;
  referenceId: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; shortUrl: string; amount: number }> {
  const keyId =
    process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Missing Razorpay API credentials");
  }

  const client = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  const cleanPhone = params.customerPhone.replace(/[^0-9]/g, "");
  const formattedPhone =
    cleanPhone.length === 10 ? `+91${cleanPhone}` : `+${cleanPhone}`;

  const link = await client.paymentLink.create({
    amount: params.amountPaise,
    currency: "INR",
    accept_partial: false,
    description: params.description,
    reference_id: params.referenceId,
    customer: {
      name: params.customerName,
      contact: formattedPhone,
    },
    notify: {
      sms: false,
      email: false,
    },
    notes: params.notes,
  });

  return {
    id: link.id,
    shortUrl: link.short_url,
    amount: Number(link.amount),
  };
}
