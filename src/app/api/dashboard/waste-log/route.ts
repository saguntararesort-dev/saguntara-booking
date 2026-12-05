import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { wasteLogSchema } from "@/lib/validations/settings";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { calculateWasteLossPaise } from "@/services/inventory";

export async function GET() {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("daily_waste_logs")
    .select("*, food_menu(name_en, unit)")
    .order("log_date", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ logs: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = wasteLogSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid waste log payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const serviceClient = createServiceClient();

  const { data: menuItem } = await serviceClient
    .from("food_menu")
    .select("id, purchase_price_paise")
    .eq("id", d.menuItemId)
    .maybeSingle();

  if (!menuItem) {
    return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  }

  const lossAmountPaise = calculateWasteLossPaise(
    d.wastedQty,
    d.homeUseQty,
    menuItem.purchase_price_paise
  );

  const { data: log, error } = await serviceClient
    .from("daily_waste_logs")
    .insert({
      homestay_id: d.homestayId,
      menu_item_id: d.menuItemId,
      log_date: d.logDate,
      ordered_qty: d.orderedQty,
      billed_qty: d.billedQty,
      wasted_qty: d.wastedQty,
      home_use_qty: d.homeUseQty,
      loss_amount_paise: lossAmountPaise,
      notes: d.notes ?? null,
      recorded_by: auth.userId,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ log }, { status: 201 });
}
