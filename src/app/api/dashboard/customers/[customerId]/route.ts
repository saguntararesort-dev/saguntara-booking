import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { customerId } = await context.params;
  if (!z.string().uuid().safeParse(customerId).success) {
    return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: customer, error: custErr } = await supabase
    .from("customers")
    .select("*")
    .eq("id", customerId)
    .maybeSingle();

  if (custErr || !customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const [{ data: bookings }, { data: invoices }] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, booking_code, check_in_date, check_out_date, status, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, created_at, rooms(room_number, name)"
      )
      .or(`customer_id.eq.${customerId},guest_phone.eq.${customer.phone}`)
      .eq("is_archived", false)
      .order("check_in_date", { ascending: false }),
    supabase
      .from("invoices")
      .select("id, booking_id, invoice_number, template_id, status, snapshot_json, finalized_at, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false }),
  ]);

  const bookingList = bookings ?? [];
  const totalBilledPaise = bookingList.reduce(
    (sum, b) =>
      sum +
      b.room_total_paise +
      b.food_total_paise +
      (b.extra_charges_paise ?? 0) -
      b.discount_paise,
    0
  );
  const totalPendingPaise = bookingList.reduce(
    (sum, b) => sum + (b.final_balance_paise ?? 0),
    0
  );
  const totalPaidPaise = Math.max(0, totalBilledPaise - totalPendingPaise);

  return NextResponse.json({
    customer,
    bookings: bookingList,
    invoices: invoices ?? [],
    summary: {
      totalBilledPaise,
      totalPaidPaise,
      totalPendingPaise,
      staysCount: bookingList.length,
    },
  });
}
