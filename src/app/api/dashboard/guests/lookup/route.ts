import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, "Valid 10-digit mobile required");

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const rawPhone = searchParams.get("phone") ?? "";
  const parsed = phoneSchema.safeParse(rawPhone);
  if (!parsed.success) {
    return NextResponse.json({ found: false, guestName: null, previousStays: 0 });
  }

  const digits = parsed.data.replace(/[^0-9]/g, "").slice(-10);
  const serviceClient = createServiceClient();

  const { data: matches, count } = await serviceClient
    .from("bookings")
    .select("guest_name", { count: "exact" })
    .or(`guest_phone.eq.${digits},guest_phone.eq.+91${digits}`)
    .eq("is_archived", false)
    .order("created_at", { ascending: false })
    .limit(1);

  const first = matches?.[0];
  return NextResponse.json({
    found: Boolean(first),
    guestName: first?.guest_name ?? null,
    previousStays: count ?? 0,
  });
}
