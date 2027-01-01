"use client";

import { formatDateDDMMYYYY } from "@/lib/date";
import {
  buildUpiPaymentUri,
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
} from "@/lib/upi";
import { formatInr } from "@/services/pricing";
import UpiQrCode from "./UpiQrCode";
import type {
  CleanCustomerInvoice,
  InvoiceTemplateId,
} from "@/services/pos";

const TEMPLATE_LABELS: Record<InvoiceTemplateId, string> = {
  COASTAL_CLASSIC: "A · Coastal Classic",
  MINIMAL_MODERN: "B · Minimal Modern",
  WARM_KONKAN: "C · Warm Konkan",
};

function toTitleCase(value: string): string {
  return value
    .trim()
    .replace(/\b([a-zA-Z])([a-zA-Z']*)/g, (_, first: string, rest: string) => {
      return first.toUpperCase() + rest.toLowerCase();
    });
}

function formatQtyUnit(qty: number, unit?: string): string {
  const normalized = (unit ?? "").toUpperCase();
  const singularPlural: Record<string, [string, string]> = {
    PLATE: ["Plate", "Plates"],
    CUP: ["Cup", "Cups"],
    GLASS: ["Glass", "Glasses"],
    PIECE: ["Pc", "Pcs"],
    BOTTLE: ["Bottle", "Bottles"],
    THALI: ["Thali", "Thalis"],
    PACK: ["Pack", "Packs"],
    CAN: ["Can", "Cans"],
    KG: ["Kg", "Kg"],
    LITER: ["Ltr", "Ltr"],
    NIGHT: ["Night", "Nights"],
  };
  const pair = singularPlural[normalized] ?? ["Pc", "Pcs"];
  return `${qty} ${qty === 1 ? pair[0] : pair[1]}`;
}

function formatRoomLabel(rl: {
  roomNumber?: string;
  roomName?: string;
  selectedMode?: "AC" | "NON_AC";
}, fallbackLabel: string): string {
  const base = rl.roomNumber
    ? `Room ${rl.roomNumber}${rl.roomName ? ` — ${toTitleCase(rl.roomName)}` : ""}`
    : toTitleCase(fallbackLabel);
  if (!rl.selectedMode) return base;
  const modeText = rl.selectedMode === "NON_AC" ? "Non-AC Mode" : "AC";
  return `${base} (${modeText})`;
}

export default function InvoiceTemplates({
  invoice,
  templateId,
  printMode,
  publicMode = false,
  onSelectTemplate,
  onPrint,
  onSendWhatsApp,
  onClose,
}: {
  invoice: CleanCustomerInvoice;
  templateId: InvoiceTemplateId;
  printMode: "A4" | "THERMAL_80MM";
  publicMode?: boolean;
  onSelectTemplate: (next: InvoiceTemplateId) => void;
  onPrint: () => void;
  onSendWhatsApp: () => void;
  onClose: () => void;
}) {
  const dayGroups = invoice.dayGroups ?? [];
  const nightsTotal = Math.max(
    1,
    Math.round(
      (new Date(invoice.checkOutDate).getTime() -
        new Date(invoice.checkInDate).getTime()) /
        86400000
    ) || 1
  );
  const roomLines =
    invoice.roomLines && invoice.roomLines.length > 0
      ? invoice.roomLines
      : [
          {
            roomNumber: invoice.roomLabel,
            roomName: "",
            nights: nightsTotal,
            nightlyRatePaise: Math.round(invoice.roomTotalPaise / nightsTotal),
            totalPaise: invoice.roomTotalPaise,
          },
        ];

  const invNumber =
    invoice.invoiceNumber || invoice.bookingCode.replace("SGT-", "INV-");
  const roomsSummary = roomLines
    .map((r) => (r.roomNumber ? `Room ${r.roomNumber}` : invoice.roomLabel))
    .join(", ");
  const foodAndExtrasPaise =
    invoice.foodTotalPaise + invoice.extraChargesPaise;
  const grandTotalPaise =
    foodAndExtrasPaise +
    invoice.roomTotalPaise -
    invoice.discountPaise +
    invoice.cgstPaise +
    invoice.sgstPaise;
  const todayFormatted = formatDateDDMMYYYY(
    new Date().toISOString().slice(0, 10)
  );
  const effectiveUpiId = invoice.upiId || DEFAULT_UPI_ID;
  const effectivePayeeName = invoice.upiPayeeName || DEFAULT_UPI_PAYEE_NAME;
  const upiUri =
    invoice.baseBalanceDuePaise > 0
      ? buildUpiPaymentUri({
          upiId: effectiveUpiId,
          payeeName: effectivePayeeName,
          amountPaise: invoice.baseBalanceDuePaise,
          transactionNote: `Bill ${invNumber}`,
        })
      : null;

  const controlsBar = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 print:hidden">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Template:
        </span>
        {(Object.keys(TEMPLATE_LABELS) as InvoiceTemplateId[]).map((tid) => (
          <button
            key={tid}
            type="button"
            onClick={() => onSelectTemplate(tid)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              templateId === tid
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {TEMPLATE_LABELS[tid]}
          </button>
        ))}
      </div>
    </div>
  );

  const stickyFooterBar = (
    <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur print:hidden">
      <button
        type="button"
        onClick={onClose}
        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
      >
        Close
      </button>
      <button
        type="button"
        onClick={onSendWhatsApp}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
      >
        Share on WhatsApp
      </button>
      <button
        type="button"
        onClick={onPrint}
        className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
      >
        Print / Save PDF
      </button>
    </div>
  );

  const widthCls =
    printMode === "THERMAL_80MM" ? "max-w-[340px]" : "max-w-3xl";

  return (
    <div
      className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:shadow-none ${widthCls}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex-1 overflow-y-auto p-4 pb-0 print:overflow-visible print:p-0">
      {controlsBar}

      {/* TEMPLATE A: COASTAL CLASSIC */}
      {templateId === "COASTAL_CLASSIC" && (
        <div className="mx-auto max-w-3xl border border-slate-300 bg-white font-sans text-slate-800 shadow-sm print:border-none print:shadow-none">
          {/* Header */}
          <div className="flex items-start justify-between bg-sky-900 px-8 py-6 text-white">
            <div>
              <h1 className="text-2xl font-bold tracking-wide">
                SAGUNTARA BEACH HOMESTAY
              </h1>
              <p className="mt-1 text-sm text-sky-200">
                Kelus-Kalvibandar, Vengurla, Sindhudurg
              </p>
              {invoice.gstEnabled && invoice.gstin && (
                <p className="mt-0.5 font-mono text-xs text-sky-200">
                  GSTIN: {invoice.gstin}
                </p>
              )}
            </div>
            <div className="text-right">
              <span className="text-xs uppercase tracking-widest text-sky-300">
                {invoice.billStatus === "FINALIZED" ? "Final Folio" : "Draft Folio"}
              </span>
              <p className="mt-0.5 font-mono text-lg font-semibold">
                #{invNumber}
              </p>
              <p className="mt-1 text-xs text-sky-200">
                Date: {todayFormatted}
              </p>
            </div>
          </div>

          {/* Guest & Stay Details */}
          <div className="grid grid-cols-2 gap-4 border-b border-slate-200 bg-sky-50 px-8 py-4 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">
                Guest Details
              </p>
              <p className="font-bold text-slate-900">{invoice.guestName}</p>
              <p className="text-slate-600">
                Booking ID: #{invoice.bookingCode}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Stay Period
              </p>
              <p className="font-mono font-semibold text-slate-900">
                {formatDateDDMMYYYY(invoice.checkInDate)} &ndash;{" "}
                {formatDateDDMMYYYY(invoice.checkOutDate)}
              </p>
              <p className="text-slate-600">
                {nightsTotal} Night{nightsTotal > 1 ? "s" : ""} | {roomsSummary}
              </p>
            </div>
          </div>

          {/* Day-Wise Food & Beverage + Room Charges at End */}
          <div className="space-y-5 px-8 py-5">
            <h2 className="border-b-2 border-sky-900 pb-1 text-xs font-bold uppercase tracking-wider text-sky-900">
              1. Day-Wise Food &amp; Beverage Charges
            </h2>

            {dayGroups.length === 0 && invoice.extraChargesPaise === 0 ? (
              <p className="text-xs text-slate-500">
                No food or extra items recorded.
              </p>
            ) : (
              dayGroups.map((grp) => (
                <div key={grp.dateIso}>
                  <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                    <span>
                      {formatDateDDMMYYYY(grp.dateIso)} ({grp.dayLabel})
                    </span>
                    <span className="font-mono">
                      Day Total: {formatInr(grp.dailySubtotalPaise)}
                    </span>
                  </div>
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-3 py-1.5 text-left">Item</th>
                        <th className="px-3 py-1.5 text-right">Qty</th>
                        <th className="px-3 py-1.5 text-right">Rate</th>
                        <th className="w-28 px-3 py-1.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {grp.items.map((it, idx) => (
                        <tr key={`${grp.dateIso}-${idx}`}>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {toTitleCase(it.name)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-slate-600">
                            {formatQtyUnit(it.quantity, it.unit)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">
                            {formatInr(it.unitPricePaise)}
                          </td>
                          <td className="w-28 px-3 py-2 text-right font-mono font-medium tabular-nums text-slate-900">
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
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                <span>Extra Charges (Mattress / Misc)</span>
                <span className="font-mono font-medium">
                  {formatInr(invoice.extraChargesPaise)}
                </span>
              </div>
            )}

            {/* Room Charges (At End) */}
            <div className="pt-2">
              <h2 className="mb-2 border-b-2 border-sky-900 pb-1 text-xs font-bold uppercase tracking-wider text-sky-900">
                2. Room Accommodation Charges
              </h2>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-1.5 text-left">Item</th>
                    <th className="px-3 py-1.5 text-right">Qty</th>
                    <th className="px-3 py-1.5 text-right">Rate</th>
                    <th className="w-28 px-3 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {roomLines.map((rl, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {formatRoomLabel(rl, invoice.roomLabel)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-slate-600">
                        {formatQtyUnit(rl.nights, "NIGHT")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">
                        {formatInr(rl.nightlyRatePaise)}
                      </td>
                      <td className="w-28 px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatInr(rl.totalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary Footer */}
          <div className="flex flex-wrap items-end justify-between gap-6 border-t border-slate-200 bg-slate-50 px-8 py-5">
            {upiUri ? (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <UpiQrCode uri={upiUri} size={104} />
                <div className="text-xs">
                  <p className="font-bold uppercase tracking-wider text-sky-900">
                    Scan &amp; Pay via UPI
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                    {formatInr(invoice.baseBalanceDuePaise)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-600">
                    {effectiveUpiId}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {effectivePayeeName}
                  </p>
                </div>
              </div>
            ) : (
              <div />
            )}
            <div className="w-72 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Food &amp; Extras Total</span>
                <span className="font-mono">
                  {formatInr(foodAndExtrasPaise)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Room Charges Total</span>
                <span className="font-mono">
                  {formatInr(invoice.roomTotalPaise)}
                </span>
              </div>
              {invoice.discountPaise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">
                    - {formatInr(invoice.discountPaise)}
                  </span>
                </div>
              )}
              {invoice.gstEnabled && (
                <div className="flex justify-between text-slate-600">
                  <span>GST (CGST + SGST)</span>
                  <span className="font-mono">
                    {formatInr(invoice.cgstPaise + invoice.sgstPaise)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-300 pt-2 font-semibold text-slate-900">
                <span>Grand Total</span>
                <span className="font-mono">{formatInr(grandTotalPaise)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Advance Paid</span>
                <span className="font-mono tabular-nums">
                  -{formatInr(invoice.advancePaidPaise)}
                </span>
              </div>
              <div className="flex justify-between rounded bg-sky-900 px-3 py-2 text-lg font-bold text-white">
                <span>Balance Due</span>
                <span className="font-mono">
                  {formatInr(invoice.baseBalanceDuePaise)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TEMPLATE B: MINIMAL MODERN */}
      {templateId === "MINIMAL_MODERN" && (
        <div className="mx-auto max-w-3xl border border-slate-200 bg-white p-10 font-sans text-slate-900 print:border-none">
          {/* Header */}
          <div className="flex items-baseline justify-between border-b border-slate-900 pb-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                Saguntara Beach Homestay
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Vengurla, Sindhudurg &bull;{" "}
                {invoice.gstEnabled && invoice.gstin
                  ? `GSTIN: ${invoice.gstin}`
                  : "Coastal Konkan Stay"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Invoice ({invoice.billStatus})
              </p>
              <p className="font-mono text-base font-bold">#{invNumber}</p>
            </div>
          </div>

          {/* Meta Row */}
          <div className="grid grid-cols-3 gap-6 border-b border-slate-100 py-6 text-sm">
            <div>
              <p className="text-xs uppercase text-slate-400">Billed To</p>
              <p className="mt-0.5 font-semibold">{invoice.guestName}</p>
              <p className="text-xs text-slate-500">
                Booking #{invoice.bookingCode}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase text-slate-400">
                Check-in / Check-out
              </p>
              <p className="mt-0.5 font-mono font-semibold">
                {formatDateDDMMYYYY(invoice.checkInDate)} &ndash;{" "}
                {formatDateDDMMYYYY(invoice.checkOutDate)}
              </p>
              <p className="text-xs text-slate-500">
                {nightsTotal} Night{nightsTotal > 1 ? "s" : ""} Stay
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase text-slate-400">Rooms Assigned</p>
              <p className="mt-0.5 font-semibold">{roomsSummary}</p>
              <p className="text-xs text-slate-500">Date: {todayFormatted}</p>
            </div>
          </div>

          {/* Day-Wise Food */}
          <div className="space-y-6 py-6">
            {dayGroups.map((grp) => (
              <div key={grp.dateIso}>
                <div className="mb-2 flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                  <span>
                    {formatDateDDMMYYYY(grp.dateIso)} &mdash; Food &amp;
                    Beverages ({grp.dayLabel})
                  </span>
                  <span className="font-mono text-slate-900">
                    {formatInr(grp.dailySubtotalPaise)}
                  </span>
                </div>
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-2 py-1.5 text-left">Item</th>
                      <th className="px-2 py-1.5 text-right">Qty</th>
                      <th className="px-2 py-1.5 text-right">Rate</th>
                      <th className="w-24 px-2 py-1.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {grp.items.map((it, idx) => (
                      <tr key={`${grp.dateIso}-${idx}`}>
                        <td className="px-2 py-1.5">{toTitleCase(it.name)}</td>
                        <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-500">
                          {formatQtyUnit(it.quantity, it.unit)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-500">
                          {formatInr(it.unitPricePaise)}
                        </td>
                        <td className="w-24 px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(it.lineTotalPaise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

            {invoice.extraChargesPaise > 0 && (
              <div className="flex justify-between text-sm">
                <span>Extra Charges</span>
                <span className="font-mono">
                  {formatInr(invoice.extraChargesPaise)}
                </span>
              </div>
            )}

            {/* Room Charges */}
            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                <span>Room Charges</span>
                <span className="font-mono text-slate-900">
                  {formatInr(invoice.roomTotalPaise)}
                </span>
              </div>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-2 py-1.5 text-left">Item</th>
                    <th className="px-2 py-1.5 text-right">Qty</th>
                    <th className="px-2 py-1.5 text-right">Rate</th>
                    <th className="w-24 px-2 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roomLines.map((rl, idx) => (
                    <tr key={idx}>
                      <td className="px-2 py-1.5">
                        {formatRoomLabel(rl, invoice.roomLabel)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-500">
                        {formatQtyUnit(rl.nights, "NIGHT")}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-500">
                        {formatInr(rl.nightlyRatePaise)}
                      </td>
                      <td className="w-24 px-2 py-1.5 text-right font-mono font-medium tabular-nums">
                        {formatInr(rl.totalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="flex flex-wrap items-end justify-between gap-6 border-t-2 border-slate-900 pt-5">
            {upiUri ? (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <UpiQrCode uri={upiUri} size={96} />
                <div className="text-xs">
                  <p className="font-bold uppercase tracking-wider text-slate-800">
                    Scan &amp; Pay via UPI
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                    {formatInr(invoice.baseBalanceDuePaise)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    {effectiveUpiId}
                  </p>
                </div>
              </div>
            ) : (
              <div />
            )}
            <div className="w-64 space-y-2 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="font-mono">{formatInr(grandTotalPaise)}</span>
              </div>
              {invoice.discountPaise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">
                    - {formatInr(invoice.discountPaise)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>Advance Paid</span>
                <span className="font-mono tabular-nums">
                  -{formatInr(invoice.advancePaidPaise)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-xl font-extrabold text-slate-900">
                <span>Balance Due</span>
                <span className="font-mono">
                  {formatInr(invoice.baseBalanceDuePaise)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TEMPLATE C: WARM KONKAN HOSPITALITY */}
      {templateId === "WARM_KONKAN" && (
        <div className="mx-auto max-w-3xl overflow-hidden rounded-xl border border-amber-200 bg-orange-50/40 font-sans text-stone-800 print:rounded-none print:border-none">
          {/* Header */}
          <div className="flex items-center justify-between bg-amber-900 px-8 py-6 text-amber-50">
            <div>
              <h1 className="font-serif text-2xl font-bold tracking-wide">
                Saguntara Beach Homestay
              </h1>
              <p className="mt-1 text-xs text-amber-200">
                Authentic Konkan Stay &amp; Malvani Cuisine &bull; Vengurla
              </p>
            </div>
            <div className="rounded-lg bg-amber-800/80 px-4 py-2 text-right">
              <p className="text-[11px] uppercase tracking-wider text-amber-200">
                Receipt No.
              </p>
              <p className="font-mono text-sm font-bold">#{invNumber}</p>
            </div>
          </div>

          {/* Guest Banner */}
          <div className="flex flex-wrap justify-between gap-3 border-b border-amber-100 bg-white px-8 py-4 text-sm">
            <div>
              <span className="block text-xs text-stone-400">Guest Name</span>
              <span className="font-bold text-stone-900">
                {invoice.guestName}
              </span>
            </div>
            <div>
              <span className="block text-xs text-stone-400">Dates</span>
              <span className="font-mono font-medium">
                {formatDateDDMMYYYY(invoice.checkInDate)} &ndash;{" "}
                {formatDateDDMMYYYY(invoice.checkOutDate)} ({nightsTotal} Night
                {nightsTotal > 1 ? "s" : ""})
              </span>
            </div>
            <div className="text-right">
              <span className="block text-xs text-stone-400">Rooms</span>
              <span className="font-medium">{roomsSummary}</span>
            </div>
          </div>

          {/* Body */}
          <div className="space-y-5 bg-white px-8 py-6">
            {dayGroups.map((grp) => (
              <div
                key={grp.dateIso}
                className="overflow-hidden rounded-lg border border-amber-100"
              >
                <div className="flex justify-between bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900">
                  <span>
                    {formatDateDDMMYYYY(grp.dateIso)} &bull; Food &amp;
                    Refreshments ({grp.dayLabel})
                  </span>
                  <span className="font-mono">
                    {formatInr(grp.dailySubtotalPaise)}
                  </span>
                </div>
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-amber-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-1.5 text-left">Item</th>
                      <th className="px-3 py-1.5 text-right">Qty</th>
                      <th className="px-3 py-1.5 text-right">Rate</th>
                      <th className="w-24 px-4 py-1.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-50">
                    {grp.items.map((it, idx) => (
                      <tr key={`${grp.dateIso}-${idx}`}>
                        <td className="px-4 py-2">{toTitleCase(it.name)}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-stone-600">
                          {formatQtyUnit(it.quantity, it.unit)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-stone-500">
                          {formatInr(it.unitPricePaise)}
                        </td>
                        <td className="w-24 px-4 py-2 text-right font-mono font-medium tabular-nums">
                          {formatInr(it.lineTotalPaise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

            {invoice.extraChargesPaise > 0 && (
              <div className="flex justify-between rounded-lg border border-amber-100 px-4 py-2.5 text-sm">
                <span>Extra Charges</span>
                <span className="font-mono font-medium">
                  {formatInr(invoice.extraChargesPaise)}
                </span>
              </div>
            )}

            {/* Room Charges Card */}
            <div className="overflow-hidden rounded-lg border border-amber-200">
              <div className="flex justify-between bg-stone-100 px-4 py-2 text-xs font-bold text-stone-700">
                <span>Room Stay Summary</span>
                <span className="font-mono">
                  {formatInr(invoice.roomTotalPaise)}
                </span>
              </div>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-amber-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-1.5 text-left">Item</th>
                    <th className="px-3 py-1.5 text-right">Qty</th>
                    <th className="px-3 py-1.5 text-right">Rate</th>
                    <th className="w-24 px-4 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-50">
                  {roomLines.map((rl, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2 font-medium">
                        {formatRoomLabel(rl, invoice.roomLabel)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-stone-600">
                        {formatQtyUnit(rl.nights, "NIGHT")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-stone-500">
                        {formatInr(rl.nightlyRatePaise)}
                      </td>
                      <td className="w-24 px-4 py-2 text-right font-mono font-semibold tabular-nums">
                        {formatInr(rl.totalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Summary */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-amber-200 bg-amber-50/70 px-8 py-5">
            <div className="space-y-2">
              {upiUri && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-white p-2.5">
                  <UpiQrCode uri={upiUri} size={92} />
                  <div className="text-xs">
                    <p className="font-bold text-amber-950">
                      Scan &amp; Pay via UPI
                    </p>
                    <p className="font-mono text-sm font-bold text-emerald-700">
                      {formatInr(invoice.baseBalanceDuePaise)}
                    </p>
                    <p className="font-mono text-[11px] text-stone-500">
                      {effectiveUpiId}
                    </p>
                  </div>
                </div>
              )}
              <p className="max-w-xs text-xs text-stone-500">
                Thank you for staying at Saguntara Beach Homestay. We hope to
                welcome you back to Vengurla soon!
              </p>
            </div>
            <div className="w-64 space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Total Bill</span>
                <span className="font-mono">{formatInr(grandTotalPaise)}</span>
              </div>
              {invoice.discountPaise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">
                    - {formatInr(invoice.discountPaise)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-emerald-700">
                <span>Advance Received</span>
                <span className="font-mono tabular-nums">
                  -{formatInr(invoice.advancePaidPaise)}
                </span>
              </div>
              <div className="mt-1 flex justify-between rounded-lg bg-amber-200/80 px-3 py-2 text-base font-bold text-amber-950">
                <span>Payable Balance</span>
                <span className="font-mono">
                  {formatInr(invoice.baseBalanceDuePaise)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
      {!publicMode && stickyFooterBar}
    </div>
  );
}
