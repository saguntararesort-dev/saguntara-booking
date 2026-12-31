import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  createExpenseSchema,
  markExpensePaidSchema,
} from "@/lib/validations/dashboard";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .order("expense_date", { ascending: false })
    .limit(200);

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

  const baseInsert = {
    homestay_id: input.homestayId,
    category: input.category,
    description: input.description,
    amount_paise: input.amountPaise,
    expense_date: input.expenseDate,
    recorded_by: auth.userId,
  };

  // Try inserting with Vendor Udhari columns first; fallback if 0018 not yet applied
  let { data, error } = await supabase
    .from("expenses")
    .insert({
      ...baseInsert,
      vendor_name: input.vendorName || null,
      payment_status: input.paymentStatus,
      paid_at: input.paymentStatus === "PAID" ? new Date().toISOString() : null,
    } as never)
    .select("*")
    .single();

  if (error) {
    const retry = await supabase
      .from("expenses")
      .insert(baseInsert)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json(
      { error: error.message ?? "Failed to record expense" },
      { status: 500 }
    );
  }

  return NextResponse.json({ expense: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = markExpensePaidSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid expense update payload" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .update({
      payment_status: parsed.data.paymentStatus,
      paid_at:
        parsed.data.paymentStatus === "PAID" ? new Date().toISOString() : null,
    } as never)
    .eq("id", parsed.data.expenseId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message ?? "Failed to update expense status" },
      { status: 500 }
    );
  }

  return NextResponse.json({ expense: data });
}
