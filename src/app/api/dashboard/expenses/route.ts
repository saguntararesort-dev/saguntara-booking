import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createExpenseSchema } from "@/lib/validations/dashboard";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .order("expense_date", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load expenses" },
      { status: 500 }
    );
  }

  return NextResponse.json({ expenses: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createExpenseSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid expense payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      homestay_id: input.homestayId,
      category: input.category,
      description: input.description,
      amount_paise: input.amountPaise,
      expense_date: input.expenseDate,
      recorded_by: auth.userId,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to record expense" },
      { status: 500 }
    );
  }

  return NextResponse.json({ expense: data }, { status: 201 });
}
