import { redirect } from "next/navigation";
import {
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import ProfitReportClient, {
  type ProfitSummary,
} from "@/components/dashboard/ProfitReportClient";

export default async function ProfitPage() {
  const session = await getCurrentUserWithRole();
  if (!session || !canAccessOwnerFinance(session.role)) {
    redirect("/dashboard");
  }

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_owner_profit_summary", {
    p_start_date: monthStart,
    p_end_date: today,
  });

  const initialSummary: ProfitSummary = data?.[0] ?? {
    room_revenue_paise: 0,
    food_revenue_paise: 0,
    total_revenue_paise: 0,
    total_expenses_paise: 0,
    net_profit_paise: 0,
  };

  return (
    <ProfitReportClient
      initialStartDate={monthStart}
      initialEndDate={today}
      initialSummary={initialSummary}
    />
  );
}
