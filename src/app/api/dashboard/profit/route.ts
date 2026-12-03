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
  const { data, error } = await supabase.rpc("get_owner_profit_summary", {
    p_start_date: parsed.data.startDate,
    p_end_date: parsed.data.endDate,
  });

  if (error) {
    return NextResponse.json(
      { error: "Failed to compute profit summary" },
      { status: 500 }
    );
  }

  const summary = data?.[0] ?? {
    room_revenue_paise: 0,
    food_revenue_paise: 0,
    total_revenue_paise: 0,
    total_expenses_paise: 0,
    net_profit_paise: 0,
  };

  return NextResponse.json({
    range: parsed.data,
    summary,
  });
}
