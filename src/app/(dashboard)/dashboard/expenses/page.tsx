import { redirect } from "next/navigation";
import {
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import ExpensesClient from "@/components/dashboard/ExpensesClient";

export default async function ExpensesPage() {
  const session = await getCurrentUserWithRole();
  if (!session || !canAccessOwnerFinance(session.role)) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const [{ data: homestay }, { data: expenses }] = await Promise.all([
    supabase.from("homestays").select("id").limit(1).maybeSingle(),
    supabase
      .from("expenses")
      .select("id, category, description, amount_paise, expense_date")
      .order("expense_date", { ascending: false })
      .limit(100),
  ]);

  return (
    <ExpensesClient
      homestayId={homestay?.id ?? ""}
      initialExpenses={expenses ?? []}
    />
  );
}
