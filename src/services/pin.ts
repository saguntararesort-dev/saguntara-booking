import crypto from "crypto";

const DEFAULT_DELETE_PIN = "123";

export function hashDeletePin(pin: string): string {
  return crypto
    .createHash("sha256")
    .update(`saguntara-pin:${pin.trim()}`)
    .digest("hex");
}

export function verifyDeletePin(
  inputPin: string,
  storedHash?: string | null
): boolean {
  const trimmed = inputPin.trim();
  if (!trimmed) return false;
  const expectedHash = storedHash || hashDeletePin(DEFAULT_DELETE_PIN);
  const actualHash = hashDeletePin(trimmed);

  const expectedBuf = Buffer.from(expectedHash, "utf8");
  const actualBuf = Buffer.from(actualHash, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
