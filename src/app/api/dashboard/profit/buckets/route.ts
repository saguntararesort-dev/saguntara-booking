import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  bucketTransferSchema,
  createProfitBucketSchema,
} from "@/lib/validations/dashboard";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createProfitBucketSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bucket payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: homestay } = await supabase
    .from("homestays")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (!homestay) {
    return NextResponse.json({ error: "Homestay not found" }, { status: 404 });
  }

  const d = parsed.data;
  const { data, error } = await supabase
    .from("profit_buckets" as never)
    .insert({
      homestay_id: homestay.id,
      name: d.name,
      category: d.category,
      monthly_target_paise: d.monthlyTargetPaise,
      total_goal_paise: d.totalGoalPaise,
      priority_order: d.priorityOrder,
    } as never)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message ?? "Run migration 0018 in Supabase SQL Editor first." },
      { status: 500 }
    );
  }

  return NextResponse.json({ bucket: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = bucketTransferSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid transfer payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: bucket } = await supabase
    .from("profit_buckets" as never)
    .select("id, homestay_id, transferred_total_paise")
    .eq("id", parsed.data.bucketId)
    .maybeSingle();

  if (!bucket) {
    return NextResponse.json({ error: "Bucket not found" }, { status: 404 });
  }

  const b = bucket as unknown as {
    id: string;
    homestay_id: string;
    transferred_total_paise: number;
  };

  const [{ error: txErr }, { error: updErr }] = await Promise.all([
    supabase.from("profit_bucket_transfers" as never).insert({
      bucket_id: b.id,
      homestay_id: b.homestay_id,
      amount_paise: parsed.data.amountPaise,
      period_month: parsed.data.periodMonth,
      notes: parsed.data.notes || null,
      transferred_by: auth.userId,
    } as never),
    supabase
      .from("profit_buckets" as never)
      .update({
        transferred_total_paise:
          (b.transferred_total_paise ?? 0) + parsed.data.amountPaise,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("id", b.id),
  ]);

  if (txErr || updErr) {
    return NextResponse.json(
      { error: (txErr ?? updErr)?.message ?? "Failed to record transfer" },
      { status: 500 }
    );
  }

  return NextResponse.json({ transferred: true });
}

export async function DELETE(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid bucket ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profit_buckets" as never)
    .update({ is_active: false, updated_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: error.message ?? "Failed to archive bucket" },
      { status: 500 }
    );
  }

  return NextResponse.json({ archived: true, id });
}
