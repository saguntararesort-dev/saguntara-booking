export const DEFAULT_UPI_ID = "abhivengurlekar3357@okicici";
export const DEFAULT_UPI_PAYEE_NAME = "Saguntara Beach Homestay";

export function buildUpiPaymentUri(params: {
  upiId?: string | null;
  payeeName?: string | null;
  amountPaise: number;
  transactionNote?: string;
}): string | null {
  const upiId = (params.upiId ?? "").trim() || DEFAULT_UPI_ID;
  const payeeName =
    (params.payeeName ?? "").trim() || DEFAULT_UPI_PAYEE_NAME;
  if (!upiId || params.amountPaise <= 0) return null;

  const amountRupees = (params.amountPaise / 100).toFixed(2);
  const note = (params.transactionNote ?? "Homestay Bill Payment").slice(0, 80);

  const query = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: amountRupees,
    cu: "INR",
    tn: note,
  });

  return `upi://pay?${query.toString()}`;
}
