"use client";

import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";
import type {
  CleanCustomerInvoice,
  InvoiceTemplateId,
} from "@/services/pos";

const TEMPLATE_META: Record<
  InvoiceTemplateId,
  {
    label: string;
    wrapperCls: string;
    headerCls: string;
    accentText: string;
    dayBannerCls: string;
    tableBorderCls: string;
    summaryBoxCls: string;
  }
> = {
  COASTAL_CLASSIC: {
    label: "A · Coastal Classic",
    wrapperCls: "border-2 border-sky-900 bg-white text-slate-900",
    headerCls: "border-b-2 border-sky-900 bg-sky-950 text-white p-4 -mx-6 -mt-6 mb-4 rounded-t-xl",
    accentText: "text-sky-900",
    dayBannerCls: "bg-sky-50 border-y border-sky-200 text-sky-950",
    tableBorderCls: "border border-sky-200",
    summaryBoxCls: "border-t-2 border-sky-900 bg-sky-50/60 p-3 rounded-lg",
  },
  MINIMAL_MODERN: {
    label: "B · Minimal Modern",
    wrapperCls: "border border-slate-300 bg-white text-slate-900",
    headerCls: "border-b border-slate-200 pb-4 mb-5",
    accentText: "text-slate-900",
    dayBannerCls: "border-b border-slate-300 bg-slate-50 text-slate-800",
    tableBorderCls: "border-b border-slate-200",
    summaryBoxCls: "border-t-2 border-slate-900 pt-3",
  },
  WARM_KONKAN: {
    label: "C · Warm Konkan",
    wrapperCls: "border-2 border-amber-800/40 bg-[#FFFDF9] text-stone-900",
    headerCls: "border-b-2 border-amber-700/30 bg-amber-50 p-4 -mx-6 -mt-6 mb-4 rounded-t-xl",
    accentText: "text-amber-900",
    dayBannerCls: "bg-amber-100/70 border-y border-amber-200 text-amber-950",
    tableBorderCls: "border border-amber-200/80",
    summaryBoxCls: "border-t-2 border-amber-800 bg-amber-50/80 p-3 rounded-xl",
  },
};

export default function InvoiceTemplates({
  invoice,
  templateId,
  printMode,
  onSelectTemplate,
  onPrint,
  onSendWhatsApp,
  onClose,
}: {
  invoice: CleanCustomerInvoice;
  templateId: InvoiceTemplateId;
  printMode: "A4" | "THERMAL_80MM";
  onSelectTemplate: (next: InvoiceTemplateId) => void;
  onPrint: () => void;
  onSendWhatsApp: () => void;
  onClose: () => void;
}) {
  const theme = TEMPLATE_META[templateId];
  const dayGroups = invoice.dayGroups ?? [];
  const roomLines =
    invoice.roomLines && invoice.roomLines.length > 0
      ? invoice.roomLines
      : [
          {
            roomNumber: invoice.roomLabel,
            roomName: "",
            nights: Math.max(
              1,
              Math.round(
                (new Date(invoice.checkOutDate).getTime() -
                  new Date(invoice.checkInDate).getTime()) /
                  86400000
              ) || 1
            ),
            nightlyRatePaise: invoice.roomTotalPaise,
            totalPaise: invoice.roomTotalPaise,
          },
        ];

  const grossSubtotalPaise =
    invoice.roomTotalPaise +
    invoice.foodTotalPaise +
    invoice.extraChargesPaise;

  return (
    <div
      className={`w-full overflow-y-auto rounded-2xl p-6 shadow-2xl print:max-w-none print:rounded-none print:border-0 print:shadow-none ${
        printMode === "THERMAL_80MM" ? "max-w-[340px]" : "max-w-3xl"
      } ${theme.wrapperCls}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Template Switcher (hidden on print) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3 print:hidden">
        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
          Invoice Template
        </span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TEMPLATE_META) as InvoiceTemplateId[]).map((tid) => (
            <button
              key={tid}
              type="button"
              onClick={() => onSelectTemplate(tid)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                templateId === tid
                  ? "bg-stone-900 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              {TEMPLATE_META[tid].label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. TOP SECTION: Homestay Header, Guest, Booking ID, Dates, Invoice # */}
      <div className={theme.headerCls}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-xl font-bold">
              Saguntara Beach Homestay
            </h2>
            <p className="text-xs opacity-80">
              Coastal Konkan Hospitality &middot; Malvani Dining
            </p>
            {invoice.gstEnabled && invoice.gstin && (
              <p className="mt-0.5 font-mono text-[11px] opacity-85">
                GSTIN: {invoice.gstin}
              </p>
            )}
          </div>
          <div className="text-right font-mono text-xs">
            <div className="font-bold">
              {invoice.invoiceNumber ||
                invoice.bookingCode.replace("SGT-", "INV-")}
            </div>
            <div className="opacity-80">Booking: {invoice.bookingCode}</div>
            <span
              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                invoice.billStatus === "FINALIZED"
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {invoice.billStatus}
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
          <div>
            <span className="opacity-75">Guest:</span>{" "}
            <strong>{invoice.guestName}</strong>
          </div>
          <div className="sm:text-right">
            <span className="opacity-75">Stay:</span>{" "}
            <strong>
              {formatDateDDMMYYYY(invoice.checkInDate)} &rarr;{" "}
              {formatDateDDMMYYYY(invoice.checkOutDate)}
            </strong>
          </div>
        </div>
      </div>

      {/* 2. MIDDLE SECTION (CHRONOLOGICAL): Date-Wise Food, Beverage & Extras */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className={`text-xs font-bold uppercase tracking-wider ${theme.accentText}`}>
            Food, Beverages &amp; Extras (Chronological)
          </h3>
          {invoice.editedAt && (
            <span className="text-[10px] opacity-60">
              Updated {new Date(invoice.editedAt).toLocaleString("en-IN")}
            </span>
          )}
        </div>

        {dayGroups.length === 0 && invoice.extraChargesPaise === 0 ? (
          <p className="rounded-lg border border-dashed border-stone-300 px-3 py-3 text-center text-xs text-stone-500">
            No food, beverage, or extra items recorded.
          </p>
        ) : (
          dayGroups.map((grp) => (
            <div key={grp.dateIso} className={`overflow-hidden rounded-lg ${theme.tableBorderCls}`}>
              <div
                className={`flex items-center justify-between px-3 py-1.5 text-xs font-bold ${theme.dayBannerCls}`}
              >
                <span>
                  {grp.dayLabel} &mdash; {formatDateDDMMYYYY(grp.dateIso)}
                </span>
                <span className="font-mono">
                  Day Subtotal: {formatInr(grp.dailySubtotalPaise)}
                </span>
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200/70 text-[10px] uppercase opacity-70">
                    <th className="px-3 py-1.5">Item</th>
                    <th className="px-2 py-1.5 text-center">Qty</th>
                    <th className="px-2 py-1.5 text-right">Rate</th>
                    <th className="px-3 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {grp.items.map((it, idx) => (
                    <tr key={`${grp.dateIso}-${idx}`}>
                      <td className="px-3 py-1.5">{it.name}</td>
                      <td className="px-2 py-1.5 text-center font-mono">
                        {it.quantity}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono">
                        {formatInr(it.unitPricePaise)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-semibold">
                        {formatInr(it.lineTotalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}

        {invoice.extraChargesPaise > 0 && (
          <div className="flex justify-between rounded-lg border border-stone-200 px-3 py-2 text-xs">
            <span>Extra Charges (Mattress / Late Checkout / Misc)</span>
            <span className="font-mono font-semibold">
              {formatInr(invoice.extraChargesPaise)}
            </span>
          </div>
        )}
      </div>

      {/* 3. BOTTOM SECTION: Itemized Room Charges Exclusively at End */}
      <div className="mt-5 space-y-2">
        <h3 className={`text-xs font-bold uppercase tracking-wider ${theme.accentText}`}>
          Room Stay Charges
        </h3>
        <div className={`overflow-hidden rounded-lg ${theme.tableBorderCls}`}>
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-stone-100">
              {roomLines.map((rl, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2 font-medium">
                    {rl.roomNumber
                      ? `Room ${rl.roomNumber}${rl.roomName ? ` (${rl.roomName})` : ""}`
                      : invoice.roomLabel}
                    {rl.selectedMode ? ` · ${rl.selectedMode}` : ""} &times;{" "}
                    {rl.nights} Night{rl.nights > 1 ? "s" : ""}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">
                    {formatInr(rl.totalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. SUMMARY FOOTER */}
      <div className={`mt-5 space-y-1 text-xs ${theme.summaryBoxCls}`}>
        <div className="flex justify-between">
          <span>Gross Subtotal</span>
          <span className="font-mono">{formatInr(grossSubtotalPaise)}</span>
        </div>
        {invoice.discountPaise > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Discount</span>
            <span className="font-mono">
              -{formatInr(invoice.discountPaise)}
            </span>
          </div>
        )}
        {invoice.gstEnabled && (
          <>
            <div className="flex justify-between">
              <span>CGST (6%)</span>
              <span className="font-mono">{formatInr(invoice.cgstPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span>SGST (6%)</span>
              <span className="font-mono">{formatInr(invoice.sgstPaise)}</span>
            </div>
          </>
        )}
        <div className="flex justify-between">
          <span>Advance Paid</span>
          <span className="font-mono">
            -{formatInr(invoice.advancePaidPaise)}
          </span>
        </div>
        <div className="flex justify-between border-t border-stone-300 pt-2 text-base font-extrabold">
          <span>Final Balance Due</span>
          <span className={`font-mono ${theme.accentText}`}>
            {formatInr(invoice.baseBalanceDuePaise)}
          </span>
        </div>
      </div>

      {/* Actions (hidden on print) */}
      <div className="mt-5 flex flex-wrap justify-end gap-2 print:hidden">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold"
        >
          Close
        </button>
        <button
          type="button"
          onClick={onSendWhatsApp}
          className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
        >
          Share on WhatsApp
        </button>
        <button
          type="button"
          onClick={onPrint}
          className="rounded-lg bg-stone-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-stone-800"
        >
          Print / Save PDF
        </button>
      </div>
    </div>
  );
}
