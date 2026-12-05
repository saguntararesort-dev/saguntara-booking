import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  createRoomSchema,
  updateRoomSchema,
} from "@/lib/validations/settings";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createRoomSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid room payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rooms")
    .insert({
      homestay_id: d.homestayId,
      name: d.name,
      room_number: d.roomNumber,
      category: d.category,
      bed_type: d.bedType,
      bathroom_type: d.bathroomType,
      has_balcony: d.hasBalcony,
      base_rate_paise: d.baseRatePaise,
      weekend_rate_paise: d.weekendRatePaise ?? null,
      allow_ac_switch: d.allowAcSwitch,
      non_ac_rate_paise: d.nonAcRatePaise ?? null,
      discount_enabled: d.discountEnabled,
      discount_percent: d.discountPercent,
      extra_adult_rate_paise: d.extraAdultRatePaise,
      max_adults: d.maxAdults,
      max_children: d.maxChildren,
      amenities: d.amenities,
      description: d.description ?? null,
      image_url: d.photos?.hero || d.imageUrl || null,
      photos: d.photos
        ? {
            hero: d.photos.hero || null,
            bathroom: d.photos.bathroom || null,
            balcony: d.photos.balcony || null,
            gallery: d.photos.gallery ?? [],
          }
        : { hero: d.imageUrl || null, bathroom: null, balcony: null, gallery: [] },
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ room: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = updateRoomSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid room update payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: Database["public"]["Tables"]["rooms"]["Update"] = {};
  if (typeof d.isActive === "boolean") updates.is_active = d.isActive;
  if (d.name !== undefined) updates.name = d.name;
  if (d.category !== undefined) updates.category = d.category;
  if (d.baseRatePaise !== undefined) updates.base_rate_paise = d.baseRatePaise;
  if (d.weekendRatePaise !== undefined) updates.weekend_rate_paise = d.weekendRatePaise;
  if (typeof d.allowAcSwitch === "boolean") updates.allow_ac_switch = d.allowAcSwitch;
  if (d.nonAcRatePaise !== undefined) updates.non_ac_rate_paise = d.nonAcRatePaise;
  if (typeof d.discountEnabled === "boolean") updates.discount_enabled = d.discountEnabled;
  if (d.discountPercent !== undefined) updates.discount_percent = d.discountPercent;
  if (d.amenities !== undefined) updates.amenities = d.amenities;
  if (d.imageUrl !== undefined) updates.image_url = d.imageUrl || null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rooms")
    .update(updates)
    .eq("id", d.roomId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ room: data });
}
