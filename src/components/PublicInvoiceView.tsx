"use client";

import { useState } from "react";
import { Check, Copy, Download, Smartphone } from "lucide-react";
import {
  buildUpiPaymentUri,
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
} from "@/lib/upi";
import { formatInr } from "@/services/pricing";
import InvoiceTemplates from "@/components/dashboard/InvoiceTemplates";
import type {
  CleanCustomerInvoice,
  InvoiceTemplateId,
} from "@/services/pos";

export default function PublicInvoiceView({
  invoice,
  initialTemplateId,
}: {
  invoice: CleanCustomerInvoice;
  initialTemplateId: InvoiceTemplateId;
}) {
  const [templateId, setTemplateId] =
    useState<InvoiceTemplateId>(initialTemplateId);
  const [copied, setCopied] = useState(false);

  const effectiveUpiId = invoice.upiId || DEFAULT_UPI_ID;
  const effectivePayeeName = invoice.upiPayeeName || DEFAULT_UPI_PAYEE_NAME;
  const upiUri =
    invoice.baseBalanceDuePaise > 0
      ? buildUpiPaymentUri({
          upiId: effectiveUpiId,
          payeeName: effectivePayeeName,
          amountPaise: invoice.baseBalanceDuePaise,
          transactionNote: `${invoice.bookingCode} Bill`,
        })
      : null;

  async function handleCopyUpi() {
    try {
      await navigator.clipboard.writeText(effectiveUpiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored on restricted browsers
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 print:bg-white print:p-0">
      {/* Guest Action Bar (hidden when printing / saving as PDF) */}
      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm print:hidden">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-sky-900">
            Saguntara Beach Homestay
          </p>
          <p className="text-xs text-slate-500">
            Official Guest Folio &bull;{" "}
            {invoice.invoiceNumber || invoice.bookingCode}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {upiUri && (
            <>
              <a
                href={upiUri}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Pay {formatInr(invoice.baseBalanceDuePaise)} via UPI
              </a>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "UPI Copied" : "Copy UPI ID"}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-800"
          >
            <Download className="h-3.5 w-3.5" />
            Download / Print PDF
          </button>
        </div>
      </div>

      {/* Invoice Body */}
      <div className="mx-auto max-w-3xl">
        <InvoiceTemplates
          invoice={invoice}
          templateId={templateId}
          printMode="A4"
          publicMode
          onSelectTemplate={setTemplateId}
          onPrint={() => window.print()}
          onSendWhatsApp={() => {}}
          onClose={() => {}}
        />
      </div>
    </div>
  );
}
