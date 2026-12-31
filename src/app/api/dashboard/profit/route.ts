import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { dateRangeSchema } from "@/lib/validations/dashboard";
import { createClient } from "@/lib/supabase/server";
import {
  allocateProfitToBuckets,
  computeVyaparFinanceReport,
  DEFAULT_PROFIT_BUCKETS,
  type ProfitBucketInput,
} from "@/services/finance-reports";

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;

  const parsed = dateRangeSchema.safeParse({
    startDate: url.searchParams.get("startDate") ?? monthStart,
    endDate: url.searchParams.get("endDate") ?? today,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid date range",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { startDate, endDate } = parsed.data;
  const periodMonth = startDate.slice(0, 7);
  const supabase = await createClient();

  const [
    { data: bookings },
    { data: bookingRooms },
    { data: foodOrders },
    { data: expenses },
    { data: bucketRows, error: bucketErr },
    { data: transferRows },
  ] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("is_archived", false)
      .neq("status", "CANCELLED")
      .gte("check_in_date", startDate)
      .lte("check_in_date", endDate),
    supabase
      .from("booking_rooms")
      .select("*, rooms(room_number, name)")
      .gte("check_in_date", startDate)
      .lte("check_in_date", endDate),
    supabase
      .from("food_orders")
      .select("*, food_menu(item_type, cuisine_type, unit, item_code)")
      .gte("created_at", `${startDate}T00:00:00Z`)
      .lte("created_at", `${endDate}T23:59:59Z`),
    supabase
      .from("expenses")
      .select("*")
      .gte("expense_date", startDate)
      .lte("expense_date", endDate)
      .order("expense_date", { ascending: false }),
    supabase
      .from("profit_buckets" as never)
      .select("*")
      .eq("is_active", true)
      .order("priority_order", { ascending: true }),
    supabase
      .from("profit_bucket_transfers" as never)
      .select("bucket_id, amount_paise")
      .eq("period_month", periodMonth),
  ]);

  const report = computeVyaparFinanceReport({
    startDate,
    endDate,
    todayIso: today,
    bookings: (bookings ?? []).map((b) => ({
      id: b.id,
      booking_code: b.booking_code,
      customer_id: (b as { customer_id?: string | null }).customer_id ?? null,
      guest_name: b.guest_name,
      guest_phone: b.guest_phone,
      check_in_date: b.check_in_date,
      check_out_date: b.check_out_date,
      status: b.status,
      room_total_paise: b.room_total_paise,
      food_total_paise: b.food_total_paise,
      extra_charges_paise: b.extra_charges_paise ?? 0,
      discount_paise: b.discount_paise,
      advance_paid_paise: b.advance_paid_paise,
      final_balance_paise: b.final_balance_paise,
      bill_status: b.bill_status ?? "DRAFT",
    })),
    bookingRooms: (bookingRooms ?? []).map((br) => {
      const r = Array.isArray(br.rooms) ? br.rooms[0] : br.rooms;
      const brAny = br as {
        gross_amount_paise?: number | null;
        discount_amount_paise?: number | null;
        net_amount_paise?: number | null;
      };
      return {
        id: br.id,
        booking_id: br.booking_id,
        room_id: br.room_id,
        room_number: r?.room_number ?? "",
        room_name: r?.name ?? "Room",
        check_in_date: br.check_in_date,
        check_out_date: br.check_out_date,
        nightly_rate_paise: br.nightly_rate_paise,
        gross_amount_paise: brAny.gross_amount_paise,
        discount_amount_paise: brAny.discount_amount_paise,
        net_amount_paise: brAny.net_amount_paise,
      };
    }),
    foodOrders: (foodOrders ?? []).map((o) => {
      const fm = Array.isArray(o.food_menu) ? o.food_menu[0] : o.food_menu;
      const oAny = o as {
        gross_amount_paise?: number | null;
        discount_amount_paise?: number | null;
        net_amount_paise?: number | null;
      };
      return {
        id: o.id,
        booking_id: o.booking_id,
        item_name_snapshot: o.item_name_snapshot,
        quantity: o.quantity,
        unit_price_paise: o.unit_price_paise,
        total_price_paise: o.total_price_paise,
        gross_amount_paise: oAny.gross_amount_paise,
        discount_amount_paise: oAny.discount_amount_paise,
        net_amount_paise: oAny.net_amount_paise,
        is_cooking_service: Boolean(o.is_cooking_service),
        order_date: o.order_date,
        created_at: o.created_at,
        item_type: fm?.item_type ?? null,
        cuisine_type: fm?.cuisine_type ?? null,
        unit: fm?.unit ?? null,
        item_code: fm?.item_code ?? null,
      };
    }),
    expenses: (expenses ?? []).map((e) => {
      const eAny = e as {
        vendor_name?: string | null;
        payment_status?: string | null;
        paid_at?: string | null;
      };
      return {
        id: e.id,
        category: e.category,
        description: e.description,
        amount_paise: e.amount_paise,
        expense_date: e.expense_date,
        vendor_name: eAny.vendor_name ?? null,
        payment_status: eAny.payment_status ?? "PAID",
        paid_at: eAny.paid_at ?? null,
      };
    }),
  });

  const activeBuckets: ProfitBucketInput[] =
    !bucketErr && bucketRows && bucketRows.length > 0
      ? (bucketRows as unknown as ProfitBucketInput[])
      : DEFAULT_PROFIT_BUCKETS;

  const transferredMap: Record<string, number> = {};
  for (const t of (transferRows ?? []) as Array<{
    bucket_id: string;
    amount_paise: number;
  }>) {
    transferredMap[t.bucket_id] =
      (transferredMap[t.bucket_id] ?? 0) + (t.amount_paise ?? 0);
  }

  const bucketAllocation = allocateProfitToBuckets(
    report.kpis.trueCashProfitPaise,
    activeBuckets,
    transferredMap
  );

  return NextResponse.json({
    range: { startDate, endDate, periodMonth },
    report,
    bucketAllocation,
    bucketsSeededFallback: Boolean(bucketErr),
  });
}
