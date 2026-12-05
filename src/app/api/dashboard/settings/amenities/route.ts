import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { customAmenitySchema } from "@/lib/validations/settings";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = customAmenitySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid amenity label" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("custom_amenities")
    .upsert(
      { homestay_id: parsed.data.homestayId, label: parsed.data.label },
      { onConflict: "homestay_id,label" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ amenity: data }, { status: 201 });
}
