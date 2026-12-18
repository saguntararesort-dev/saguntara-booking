import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient, createServiceClient } from "@/lib/supabase/server";

const querySchema = z
  .object({
    checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((d) => d.checkOut > d.checkIn, {
    message: "checkOut must be after checkIn",
  });

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    checkIn: searchParams.get("checkIn") ?? "",
    checkOut: searchParams.get("checkOut") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid checkIn and checkOut dates (YYYY-MM-DD) are required" },
      { status: 400 }
    );
  }

  const { checkIn, checkOut } = parsed.data;
  let dbClient = createServiceClient();

  let [
    { data: rooms, error: roomsErr },
    { data: bookedRooms },
    { data: directBookings },
    { data: otaBlocks },
  ] = await Promise.all([
    dbClient
      .from("rooms")
      .select(
        "id, name, room_number, category, room_category, base_rate_paise, allow_ac_switch, non_ac_rate_paise, base_capacity, max_capacity, extra_bed_allowed, extra_bed_rate, max_adults, max_children"
      )
      .eq("is_active", true)
      .eq("is_archived", false)
      .order("room_number", { ascending: true }),
    dbClient
      .from("booking_rooms")
      .select("room_id")
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"])
      .lt("check_in_date", checkOut)
      .gt("check_out_date", checkIn),
    dbClient
      .from("bookings")
      .select("room_id")
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"])
      .eq("is_archived", false)
      .lt("check_in_date", checkOut)
      .gt("check_out_date", checkIn),
    dbClient
      .from("external_calendar_blocks")
      .select("room_id")
      .lt("start_date", checkOut)
      .gt("end_date", checkIn),
  ]);

  if (roomsErr) {
    dbClient = await createClient();
    const retry = await Promise.all([
      dbClient
        .from("rooms")
        .select(
          "id, name, room_number, category, room_category, base_rate_paise, allow_ac_switch, non_ac_rate_paise, base_capacity, max_capacity, extra_bed_allowed, extra_bed_rate, max_adults, max_children"
        )
        .eq("is_active", true)
        .eq("is_archived", false)
        .order("room_number", { ascending: true }),
      dbClient
        .from("booking_rooms")
        .select("room_id")
        .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"])
        .lt("check_in_date", checkOut)
        .gt("check_out_date", checkIn),
      dbClient
        .from("bookings")
        .select("room_id")
        .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"])
        .eq("is_archived", false)
        .lt("check_in_date", checkOut)
        .gt("check_out_date", checkIn),
      dbClient
        .from("external_calendar_blocks")
        .select("room_id")
        .lt("start_date", checkOut)
        .gt("end_date", checkIn),
    ]);
    rooms = retry[0].data;
    roomsErr = retry[0].error;
    bookedRooms = retry[1].data;
    directBookings = retry[2].data;
    otaBlocks = retry[3].data;
  }

  if (roomsErr) {
    return NextResponse.json(
      { error: `Failed to query available rooms: ${roomsErr.message}` },
      { status: 500 }
    );
  }

  const occupiedIds = new Set<string>([
    ...(bookedRooms ?? []).map((r) => r.room_id),
    ...(directBookings ?? []).map((b) => b.room_id),
    ...(otaBlocks ?? []).map((o) => o.room_id),
  ]);

  const availableRooms = (rooms ?? []).filter((r) => !occupiedIds.has(r.id));
  return NextResponse.json({ rooms: availableRooms });
}
