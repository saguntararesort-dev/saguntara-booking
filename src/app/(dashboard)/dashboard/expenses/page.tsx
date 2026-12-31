import { redirect } from "next/navigation";
import {
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import ExpensesClient from "@/components/dashboard/ExpensesClient";

export const dynamic = "force-dynamic";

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
      .select("*")
      .order("expense_date", { ascending: false })
      .limit(200),
  ]);

  return (
    <ExpensesClient
      homestayId={homestay?.id ?? ""}
      initialExpenses={(expenses ?? []).map((e) => {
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
          payment_status:
            eAny.payment_status === "UDHARI_PENDING" ? "UDHARI_PENDING" : "PAID",
          paid_at: eAny.paid_at ?? null,
        };
      })}
    />
  );
}
