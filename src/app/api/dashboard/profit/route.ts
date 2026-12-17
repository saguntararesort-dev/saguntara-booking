import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { dateRangeSchema } from "@/lib/validations/dashboard";
import { createClient } from "@/lib/supabase/server";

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

  const supabase = await createClient();
  const [{ data, error }, { data: bookings }, { data: orders }] = await Promise.all([
    supabase.rpc("get_owner_profit_summary", {
      p_start_date: parsed.data.startDate,
      p_end_date: parsed.data.endDate,
    }),
    supabase
      .from("bookings")
      .select(
        "room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise"
      )
      .eq("is_archived", false)
      .neq("status", "CANCELLED")
      .gte("check_in_date", parsed.data.startDate)
      .lte("check_in_date", parsed.data.endDate),
    supabase
      .from("food_orders")
      .select("total_price_paise, is_cooking_service, food_menu(item_type)")
      .gte("created_at", `${parsed.data.startDate}T00:00:00Z`)
      .lte("created_at", `${parsed.data.endDate}T23:59:59Z`),
  ]);

  if (error) {
    return NextResponse.json(
      { error: "Failed to compute profit summary" },
      { status: 500 }
    );
  }

  let malvaniFoodPaise = 0;
  let retailItemsPaise = 0;
  let perKgCookingPaise = 0;

  for (const o of orders ?? []) {
    if (o.is_cooking_service) {
      perKgCookingPaise += o.total_price_paise ?? 0;
    } else {
      const menuRow = Array.isArray(o.food_menu) ? o.food_menu[0] : o.food_menu;
      if (menuRow?.item_type === "RETAIL") {
        retailItemsPaise += o.total_price_paise ?? 0;
      } else {
        malvaniFoodPaise += o.total_price_paise ?? 0;
      }
    }
  }

  const totalBilledPaise = (bookings ?? []).reduce(
    (s, b) =>
      s +
      Math.max(
        0,
        b.room_total_paise +
          b.food_total_paise +
          (b.extra_charges_paise ?? 0) -
          b.discount_paise
      ),
    0
  );
  const advanceCollectedPaise = (bookings ?? []).reduce(
    (s, b) => s + (b.advance_paid_paise ?? 0),
    0
  );
  const pendingBalancePaise = (bookings ?? []).reduce(
    (s, b) => s + (b.final_balance_paise ?? 0),
    0
  );

  const summary = data?.[0] ?? {
    room_revenue_paise: 0,
    food_revenue_paise: 0,
    total_revenue_paise: 0,
    total_expenses_paise: 0,
    net_profit_paise: 0,
  };

  return NextResponse.json({
    range: parsed.data,
    summary: {
      ...summary,
      malvani_food_paise: malvaniFoodPaise,
      retail_items_paise: retailItemsPaise,
      per_kg_cooking_paise: perKgCookingPaise,
      total_billed_paise: totalBilledPaise,
      advance_collected_paise: advanceCollectedPaise,
      pending_balance_paise: pendingBalancePaise,
    },
  });
}
