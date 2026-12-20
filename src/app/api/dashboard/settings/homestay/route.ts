import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { homestaySettingsSchema } from "@/lib/validations/settings";
import { createServiceClient } from "@/lib/supabase/server";
import { hashDeletePin } from "@/services/pin";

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
  const supabase = createServiceClient();

  const payload = {
    name: d.name,
    slug: d.slug,
    address: d.address,
    phone: d.phone,
    email: d.email || null,
    ...(d.tagline !== undefined ? { tagline: d.tagline || null } : {}),
    ...(d.heroSubtitle !== undefined
      ? { hero_subtitle: d.heroSubtitle || null }
      : {}),
    ...(d.latitude !== undefined ? { latitude: d.latitude } : {}),
    ...(d.longitude !== undefined ? { longitude: d.longitude } : {}),
    ...(d.googleMapsUrl !== undefined
      ? { google_maps_url: d.googleMapsUrl || null }
      : {}),
    ...(typeof d.gstEnabled === "boolean"
      ? { gst_enabled: d.gstEnabled }
      : {}),
    ...(d.gstin !== undefined ? { gstin: d.gstin || null } : {}),
    ...(d.googleReviewUrl !== undefined
      ? { google_review_url: d.googleReviewUrl || null }
      : {}),
    ...(d.deletePin ? { delete_pin_hash: hashDeletePin(d.deletePin) } : {}),
    ...(d.perKgCookingRatePaise !== undefined
      ? { per_kg_cooking_rate_paise: d.perKgCookingRatePaise }
      : {}),
    ...(d.upiId !== undefined ? { upi_id: d.upiId || null } : {}),
    ...(d.upiPayeeName !== undefined
      ? { upi_payee_name: d.upiPayeeName || null }
      : {}),
    check_in_time: d.checkInTime,
    check_out_time: d.checkOutTime,
    food_rules_en: d.foodRulesEn,
    food_rules_hi: d.foodRulesHi,
    food_rules_mr: d.foodRulesMr,
    ...(d.bookingPolicy ? { booking_policy: d.bookingPolicy } : {}),
    ...(d.cancellationPolicy ? { cancellation_policy: d.cancellationPolicy } : {}),
    ...(d.termsText ? { terms_text: d.termsText } : {}),
  };

  if (d.id) {
    const { data, error } = await supabase
      .from("homestays")
      .update(payload)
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
    .upsert(payload, { onConflict: "slug" })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ homestay: data }, { status: 201 });
}
