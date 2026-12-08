import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createWholesalerSchema } from "@/lib/validations/settings";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createWholesalerSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid wholesaler payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wholesalers")
    .upsert(
      {
        homestay_id: d.homestayId,
        name: d.name,
        phone: d.phone || null,
        notes: d.notes || null,
      },
      { onConflict: "homestay_id,name" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ wholesaler: data }, { status: 201 });
}
