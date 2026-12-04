import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  createRoomSchema,
  toggleRoomSchema,
} from "@/lib/validations/settings";
import { createClient } from "@/lib/supabase/server";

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
      base_rate_paise: d.baseRatePaise,
      extra_adult_rate_paise: d.extraAdultRatePaise,
      max_adults: d.maxAdults,
      max_children: d.maxChildren,
      amenities: d.amenities,
      description: d.description ?? null,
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
  const parsed = toggleRoomSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid room update payload" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rooms")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.roomId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ room: data });
}
