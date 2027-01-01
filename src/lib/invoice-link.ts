import crypto from "crypto";

function deriveInvoiceSigningKey(): Buffer | null {
  const baseSecret =
    process.env.INVOICE_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseSecret) return null;
  return crypto
    .createHmac("sha256", baseSecret)
    .update("saguntara-invoice-link-v1")
    .digest();
}

export function createInvoiceShareSignature(bookingId: string): string | null {
  const key = deriveInvoiceSigningKey();
  if (!key || !bookingId) return null;
  return crypto
    .createHmac("sha256", key)
    .update(bookingId)
    .digest("base64url");
}

export function verifyInvoiceShareSignature(
  bookingId: string,
  sig: string | undefined | null
): boolean {
  if (!bookingId || !sig) return false;
  const expected = createInvoiceShareSignature(bookingId);
  if (!expected) return false;

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(sig.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function buildInvoiceSharePath(bookingId: string): string | null {
  const sig = createInvoiceShareSignature(bookingId);
  if (!sig) return null;
  return `/invoice/${encodeURIComponent(bookingId)}?sig=${encodeURIComponent(sig)}`;
}
