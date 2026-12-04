import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { homestaySettingsSchema } from "@/lib/validations/settings";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = homestaySettingsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid homestay settings",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();

  if (d.id) {
    const { data, error } = await supabase
      .from("homestays")
      .update({
        name: d.name,
        slug: d.slug,
        address: d.address,
        phone: d.phone,
        email: d.email || null,
        check_in_time: d.checkInTime,
        check_out_time: d.checkOutTime,
        food_rules_en: d.foodRulesEn,
        food_rules_hi: d.foodRulesHi,
        food_rules_mr: d.foodRulesMr,
      })
      .eq("id", d.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ homestay: data });
  }

  const { data, error } = await supabase
    .from("homestays")
    .insert({
      name: d.name,
      slug: d.slug,
      address: d.address,
      phone: d.phone,
      email: d.email || null,
      check_in_time: d.checkInTime,
      check_out_time: d.checkOutTime,
      food_rules_en: d.foodRulesEn,
      food_rules_hi: d.foodRulesHi,
      food_rules_mr: d.foodRulesMr,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ homestay: data }, { status: 201 });
}
