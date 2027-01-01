import { createServiceClient } from "@/lib/supabase/server";
import { verifyInvoiceShareSignature } from "@/lib/invoice-link";
import { DEFAULT_UPI_ID, DEFAULT_UPI_PAYEE_NAME } from "@/lib/upi";
import {
  serializeCleanInvoice,
  type InvoiceTemplateId,
  type RoomChargeLine,
} from "@/services/pos";
import PublicInvoiceView from "@/components/PublicInvoiceView";

export const dynamic = "force-dynamic";

export default async function PublicInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ sig?: string }>;
}) {
  const { bookingId } = await params;
  const { sig } = await searchParams;

  if (!verifyInvoiceShareSignature(bookingId, sig)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">
            Invalid or Expired Invoice Link
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Please contact Saguntara Beach Homestay to request a fresh invoice
            link.
          </p>
        </div>
      </div>
    );
  }

  const supabase = createServiceClient();

  const [
    { data: homestay },
    { data: booking },
    { data: orders },
    { data: bookingRooms },
    { data: invoiceRow },
    { data: menuRows },
  ] = await Promise.all([
    supabase
      .from("homestays")
      .select("gst_enabled, gstin, upi_id, upi_payee_name")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_name, check_in_date, check_out_date, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, bill_status, rooms(room_number, name)"
      )
      .eq("id", bookingId)
      .maybeSingle(),
    supabase
      .from("food_orders")
      .select(
        "id, menu_item_id, item_name_snapshot, quantity, unit_price_paise, weight_kg, is_cooking_service, order_date"
      )
      .eq("booking_id", bookingId)
      .order("order_date", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("booking_rooms")
      .select(
        "id, room_id, check_in_date, check_out_date, nightly_rate_paise, selected_mode, status, rooms(room_number, name)"
      )
      .eq("booking_id", bookingId),
    supabase
      .from("invoices")
      .select("invoice_number, template_id, edited_at")
      .eq("booking_id", bookingId)
      .maybeSingle(),
    supabase.from("food_menu").select("id, unit"),
  ]);

  if (!booking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">
            Invoice Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This invoice could not be located. Please contact Saguntara Beach
            Homestay for assistance.
          </p>
        </div>
      </div>
    );
  }

  const unitByMenuId: Record<string, string> = {};
  for (const m of menuRows ?? []) {
    if (m.id && m.unit) unitByMenuId[m.id] = m.unit;
  }

  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const roomLines: RoomChargeLine[] = (bookingRooms ?? []).map((br) => {
    const r = Array.isArray(br.rooms) ? br.rooms[0] : br.rooms;
    const nights = Math.max(
      1,
      Math.round(
        (new Date(br.check_out_date).getTime() -
          new Date(br.check_in_date).getTime()) /
          86400000
      ) || 1
    );
    return {
      bookingRoomId: br.id,
      roomId: br.room_id,
      roomNumber: r?.room_number ?? "",
      roomName: r?.name ?? "Room",
      selectedMode: br.selected_mode,
      status: br.status,
      nights,
      nightlyRatePaise: br.nightly_rate_paise,
      totalPaise: br.nightly_rate_paise * nights,
    };
  });

  const billItems = (orders ?? []).map((o) => ({
    orderId: o.id,
    menuItemId: o.menu_item_id,
    itemName: o.item_name_snapshot,
    quantity: o.quantity,
    unitPricePaise: o.unit_price_paise,
    weightKg: o.weight_kg,
    isCookingService: o.is_cooking_service,
    orderDate: o.order_date ?? booking.check_in_date,
    unit: o.menu_item_id ? unitByMenuId[o.menu_item_id] : undefined,
  }));

  const roomTotalPaise =
    roomLines.length > 0
      ? roomLines.reduce((sum, r) => sum + r.totalPaise, 0)
      : booking.room_total_paise;

  const templateId =
    (invoiceRow?.template_id as InvoiceTemplateId | undefined) ??
    "COASTAL_CLASSIC";

  const cleanInvoice = serializeCleanInvoice({
    invoiceNumber: invoiceRow?.invoice_number,
    templateId,
    editedAt: invoiceRow?.edited_at,
    bookingCode: booking.booking_code,
    guestName: booking.guest_name,
    roomLabel: `Room ${room?.room_number ?? ""} (${room?.name ?? "Room"})`,
    checkInDate: booking.check_in_date,
    checkOutDate: booking.check_out_date,
    billStatus: (booking.bill_status as "DRAFT" | "FINALIZED") ?? "DRAFT",
    gstEnabled: homestay?.gst_enabled ?? false,
    gstin: homestay?.gstin ?? null,
    roomTotalPaise,
    extraChargesPaise: booking.extra_charges_paise ?? 0,
    discountPaise: booking.discount_paise ?? 0,
    advancePaidPaise: booking.advance_paid_paise ?? 0,
    items: billItems,
    roomLines,
    upiId:
      (homestay as { upi_id?: string | null } | null)?.upi_id || DEFAULT_UPI_ID,
    upiPayeeName:
      (homestay as { upi_payee_name?: string | null } | null)?.upi_payee_name ||
      DEFAULT_UPI_PAYEE_NAME,
  });

  return (
    <PublicInvoiceView invoice={cleanInvoice} initialTemplateId={templateId} />
  );
}
