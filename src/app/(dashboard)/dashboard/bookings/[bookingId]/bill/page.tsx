import { createClient } from "@/lib/supabase/server";
import { canAccessOwnerFinance, getCurrentUserWithRole } from "@/lib/auth/rbac";
import { DEFAULT_UPI_ID, DEFAULT_UPI_PAYEE_NAME } from "@/lib/upi";
import { buildInvoiceSharePath } from "@/lib/invoice-link";
import BookingPosClient from "@/components/dashboard/BookingPosClient";
import type { RoomChargeLine, InvoiceTemplateId } from "@/services/pos";
import type {
  DraftBillItem,
  OfflineBookingRecord,
  OfflineMenuRecord,
} from "@/lib/offline/db";

export const dynamic = "force-dynamic";

export default async function BookingBillPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;
  const supabase = await createClient();
  const session = await getCurrentUserWithRole();
  const isOwner = session ? canAccessOwnerFinance(session.role) : false;

  const [
    { data: homestay },
    { data: booking },
    { data: orders },
    { data: menu },
    { data: allOrders },
    { data: bookingRooms },
    { data: invoiceRow },
  ] = await Promise.all([
    supabase
      .from("homestays")
      .select("*")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, source, room_id, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, updated_at, rooms(room_number, name)"
      )
      .eq("id", bookingId)
      .maybeSingle(),
    supabase
      .from("food_orders")
      .select("id, menu_item_id, item_name_snapshot, quantity, unit_price_paise, weight_kg, is_cooking_service, order_date")
      .eq("booking_id", bookingId)
      .order("order_date", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("food_menu")
      .select(
        "id, name_en, name_hi, name_mr, category, item_type, unit, price_paise, current_stock, low_stock_limit, barcode, item_code, is_price_editable, search_keywords, image_url, is_available, show_on_booking_site"
      )
      .eq("is_available", true)
      .order("name_en", { ascending: true }),
    supabase
      .from("food_orders")
      .select("menu_item_id, quantity")
      .not("menu_item_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("booking_rooms")
      .select("id, room_id, check_in_date, check_out_date, nightly_rate_paise, selected_mode, status, rooms(room_number, name)")
      .eq("booking_id", bookingId),
    supabase
      .from("invoices")
      .select("invoice_number, template_id, edited_at")
      .eq("booking_id", bookingId)
      .maybeSingle(),
  ]);

  const salesCounts: Record<string, number> = {};
  for (const row of allOrders ?? []) {
    if (!row.menu_item_id) continue;
    salesCounts[row.menu_item_id] =
      (salesCounts[row.menu_item_id] ?? 0) + (row.quantity ?? 1);
  }

  let initialBooking: OfflineBookingRecord | null = null;
  if (booking) {
    const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
    initialBooking = {
      id: booking.id,
      booking_code: booking.booking_code,
      guest_name: booking.guest_name,
      guest_phone: booking.guest_phone,
      check_in_date: booking.check_in_date,
      check_out_date: booking.check_out_date,
      status: booking.status,
      source: booking.source,
      room_id: booking.room_id,
      room_name: room?.name ?? "Room",
      room_number: room?.room_number ?? "",
      room_total_paise: booking.room_total_paise,
      food_total_paise: booking.food_total_paise,
      extra_charges_paise: booking.extra_charges_paise ?? 0,
      discount_paise: booking.discount_paise,
      advance_paid_paise: booking.advance_paid_paise,
      final_balance_paise: booking.final_balance_paise,
      bill_status: booking.bill_status ?? "DRAFT",
      updated_at: booking.updated_at,
    };
  }

  const initialItems: DraftBillItem[] = (orders ?? []).map((o) => ({
    orderId: o.id,
    menuItemId: o.menu_item_id,
    itemName: o.item_name_snapshot,
    quantity: o.quantity,
    unitPricePaise: o.unit_price_paise,
    weightKg: o.weight_kg,
    isCookingService: o.is_cooking_service,
    orderDate: o.order_date ?? booking?.check_in_date,
  }));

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

  const initialMenu: OfflineMenuRecord[] = (menu ?? []).map((m) => ({
    id: m.id,
    name_en: m.name_en,
    name_hi: m.name_hi,
    name_mr: m.name_mr,
    category: m.category,
    item_type: m.item_type ?? "IN_HOUSE",
    unit: m.unit ?? "PLATE",
    price_paise: m.price_paise,
    current_stock: m.current_stock ?? 0,
    low_stock_limit: m.low_stock_limit ?? 5,
    image_url: m.image_url ?? null,
    is_available: m.is_available,
    show_on_booking_site: m.show_on_booking_site ?? true,
    sales_count: salesCounts[m.id] ?? 0,
  }));

  return (
    <BookingPosClient
      bookingId={bookingId}
      initialBooking={initialBooking}
      initialItems={initialItems}
      initialMenu={initialMenu}
      gstEnabled={homestay?.gst_enabled ?? false}
      gstin={homestay?.gstin ?? null}
      defaultCookingRatePaise={homestay?.per_kg_cooking_rate_paise ?? 25000}
      upiId={
        (homestay as { upi_id?: string | null } | null)?.upi_id ||
        DEFAULT_UPI_ID
      }
      upiPayeeName={
        (homestay as { upi_payee_name?: string | null } | null)
          ?.upi_payee_name || DEFAULT_UPI_PAYEE_NAME
      }
      isOwner={isOwner}
      roomLines={roomLines}
      initialInvoiceNumber={invoiceRow?.invoice_number}
      initialTemplateId={(invoiceRow?.template_id as InvoiceTemplateId | undefined) ?? "COASTAL_CLASSIC"}
      initialEditedAt={invoiceRow?.edited_at}
      invoiceSharePath={buildInvoiceSharePath(bookingId)}
    />
  );
}
