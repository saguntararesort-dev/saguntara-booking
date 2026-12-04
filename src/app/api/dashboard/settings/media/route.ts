import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  createMediaSchema,
  toggleMediaSchema,
} from "@/lib/validations/settings";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createMediaSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid media payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("property_media")
    .insert({
      homestay_id: d.homestayId,
      category: d.category,
      media_type: d.mediaType,
      title: d.title,
      subtitle: d.subtitle ?? null,
      media_url: d.mediaUrl,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ media: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = toggleMediaSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("property_media")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.mediaId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ media: data });
}

export async function DELETE(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const mediaId = url.searchParams.get("id");
  if (!mediaId) {
    return NextResponse.json({ error: "Missing media id" }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("property_media")
    .delete()
    .eq("id", mediaId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
