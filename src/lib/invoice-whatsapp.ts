import { formatDateDDMMYYYY } from "@/lib/date";
import {
  buildUpiPaymentUri,
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
} from "@/lib/upi";
import { formatInr } from "@/services/pricing";

export interface FormalWhatsAppBillParams {
  greeting?: string;
  guestName: string;
  bookingCode: string;
  invoiceNumber?: string | null;
  roomSummary: string;
  checkInDate: string;
  checkOutDate: string;
  roomTotalPaise: number;
  foodAndExtrasPaise: number;
  discountPaise: number;
  gstPaise?: number;
  advancePaidPaise: number;
  balanceDuePaise: number;
  upiId?: string | null;
  upiPayeeName?: string | null;
  pdfInvoiceUrl?: string | null;
}

export function formatFormalWhatsAppBillMessage(
  params: FormalWhatsAppBillParams
): string {
  const greeting = (params.greeting ?? "Namaste").trim() || "Namaste";
  const refLabel = params.invoiceNumber
    ? `#${params.invoiceNumber} (${params.bookingCode})`
    : `#${params.bookingCode}`;
  const stayLabel = `${formatDateDDMMYYYY(params.checkInDate)} to ${formatDateDDMMYYYY(params.checkOutDate)}`;
  const effectiveUpiId = (params.upiId ?? "").trim() || DEFAULT_UPI_ID;
  const effectivePayeeName =
    (params.upiPayeeName ?? "").trim() || DEFAULT_UPI_PAYEE_NAME;

  const lines: string[] = [
    `*Saguntara Beach Homestay*`,
    `Official Folio / Bill Summary`,
    ``,
    `${greeting} ${params.guestName},`,
    `Thank you for staying with us! Please find your bill summary below:`,
    ``,
    `*Bill / Booking:* ${refLabel}`,
    `*Room(s):* ${params.roomSummary}`,
    `*Stay:* ${stayLabel}`,
    ``,
    `• Room Charges: ${formatInr(params.roomTotalPaise)}`,
    `• Food & Extras: ${formatInr(params.foodAndExtrasPaise)}`,
  ];

  if (params.discountPaise > 0) {
    lines.push(`• Discount: -${formatInr(params.discountPaise)}`);
  }
  if (params.gstPaise && params.gstPaise > 0) {
    lines.push(`• GST: ${formatInr(params.gstPaise)}`);
  }
  lines.push(`• Advance Paid: -${formatInr(params.advancePaidPaise)}`);

  if (params.balanceDuePaise > 0) {
    lines.push(`*Final Balance Due: ${formatInr(params.balanceDuePaise)}*`);
    const upiUri = buildUpiPaymentUri({
      upiId: effectiveUpiId,
      payeeName: effectivePayeeName,
      amountPaise: params.balanceDuePaise,
      transactionNote: `${params.bookingCode} Bill`,
    });
    lines.push(``);
    lines.push(`*Pay via UPI:*`);
    lines.push(`UPI ID: ${effectiveUpiId} (${effectivePayeeName})`);
    if (upiUri) {
      lines.push(`Tap to Pay: ${upiUri}`);
    }
  } else {
    lines.push(`*Final Balance Due: ${formatInr(0)} (PAID IN FULL)*`);
  }

  if (params.pdfInvoiceUrl) {
    lines.push(``);
    lines.push(`*View / Download PDF Bill & UPI QR:*`);
    lines.push(params.pdfInvoiceUrl);
  }

  lines.push(``);
  lines.push(`Warm regards,`);
  lines.push(`*Saguntara Beach Homestay*`);
  lines.push(`Vengurla, Sindhudurg`);

  return lines.join("\n");
}
