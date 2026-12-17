import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import {
  createRoomSchema,
  deleteLockSchema,
  updateRoomSchema,
} from "@/lib/validations/settings";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";
import type { Database } from "@/types/database";

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const checkLinkedId = searchParams.get("checkLinkedId");
  if (!checkLinkedId) {
    return NextResponse.json({ error: "checkLinkedId is required" }, { status: 400 });
  }

  const serviceClient = createServiceClient();
  const [{ count: directCount }, { count: multiRoomCount }] = await Promise.all([
    serviceClient
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("room_id", checkLinkedId),
    serviceClient
      .from("booking_rooms")
      .select("id", { count: "exact", head: true })
      .eq("room_id", checkLinkedId),
  ]);

  const linkedCount = (directCount ?? 0) + (multiRoomCount ?? 0);
  return NextResponse.json({ linked: linkedCount > 0, linkedCount });
}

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
      item_code: d.itemCode || null,
      name: d.name,
      room_number: d.roomNumber,
      category: d.category,
      room_category: d.roomCategory,
      default_ac_mode: d.defaultAcMode,
      search_keywords: d.searchKeywords || null,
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
      base_capacity: d.baseCapacity,
      max_capacity: d.maxCapacity,
      extra_bed_allowed: d.extraBedAllowed,
      extra_bed_rate: d.extraBedRate,
      show_on_booking_page: d.showOnBookingPage,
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
  const auth = await authorizeApiRole(["owner", "manager"]);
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
  if (d.itemCode !== undefined) updates.item_code = d.itemCode || null;
  if (d.name !== undefined) updates.name = d.name;
  if (d.roomNumber !== undefined) updates.room_number = d.roomNumber;
  if (d.category !== undefined) updates.category = d.category;
  if (d.roomCategory !== undefined) updates.room_category = d.roomCategory;
  if (d.defaultAcMode !== undefined) updates.default_ac_mode = d.defaultAcMode;
  if (d.searchKeywords !== undefined) updates.search_keywords = d.searchKeywords || null;
  if (d.maxAdults !== undefined) updates.max_adults = d.maxAdults;
  if (d.baseCapacity !== undefined) updates.base_capacity = d.baseCapacity;
  if (d.maxCapacity !== undefined) updates.max_capacity = d.maxCapacity;
  if (typeof d.extraBedAllowed === "boolean") updates.extra_bed_allowed = d.extraBedAllowed;
  if (d.extraBedRate !== undefined) updates.extra_bed_rate = d.extraBedRate;
  if (typeof d.showOnBookingPage === "boolean") updates.show_on_booking_page = d.showOnBookingPage;
  if (d.extraAdultRatePaise !== undefined) updates.extra_adult_rate_paise = d.extraAdultRatePaise;
  if (d.bedType !== undefined) updates.bed_type = d.bedType;
  if (d.description !== undefined) updates.description = d.description || null;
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

export async function DELETE(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = deleteLockSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Delete confirmation and reason (5+ chars) required" },
      { status: 400 }
    );
  }

  const { id, confirmPhrase, reason, mode } = parsed.data;
  const serviceClient = createServiceClient();
  const { data: room } = await serviceClient
    .from("rooms")
    .select("id, homestay_id, name, room_number")
    .eq("id", id)
    .maybeSingle();

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const phraseOk =
    confirmPhrase.toUpperCase() === "DELETE" ||
    confirmPhrase.toLowerCase() === room.name.toLowerCase();
  if (!phraseOk) {
    return NextResponse.json(
      { error: "Confirmation phrase mismatch" },
      { status: 400 }
    );
  }

  const [{ count: directCount }, { count: multiRoomCount }] = await Promise.all([
    serviceClient
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("room_id", id),
    serviceClient
      .from("booking_rooms")
      .select("id", { count: "exact", head: true })
      .eq("room_id", id),
  ]);
  const linkedCount = (directCount ?? 0) + (multiRoomCount ?? 0);

  if (linkedCount > 0 && mode !== "ARCHIVE") {
    return NextResponse.json(
      {
        error:
          "This room is linked to existing bookings. Hard delete is blocked—please Mark Inactive / Archive instead.",
        linked: true,
        linkedCount,
      },
      { status: 409 }
    );
  }

  if (linkedCount === 0 && mode !== "ARCHIVE") {
    const { error } = await serviceClient.from("rooms").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  } else {
    const { error } = await serviceClient
      .from("rooms")
      .update({
        is_active: false,
        is_archived: true,
        deleted_at: new Date().toISOString(),
        deleted_by: auth.userId,
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  await writeAuditLog({
    homestayId: room.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "ARCHIVE_ROOM",
    entityType: "room",
    entityId: room.id,
    reason,
    metadata: { roomNumber: room.room_number, name: room.name },
  });

  return NextResponse.json({ archived: true, id: room.id });
}
