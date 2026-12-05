import { NextResponse } from "next/server";
import { roomSearchSchema } from "@/lib/validations/booking";
import { createServiceClient } from "@/lib/supabase/server";
import { calculateRoomPricing } from "@/services/pricing";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = roomSearchSchema.safeParse({
      checkInDate: url.searchParams.get("checkInDate"),
      checkOutDate: url.searchParams.get("checkOutDate"),
      adults: url.searchParams.get("adults") ?? 2,
      children: url.searchParams.get("children") ?? 0,
      category: url.searchParams.get("category") ?? "ALL",
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid search parameters",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { checkInDate, checkOutDate, adults, children, category } =
      parsed.data;
    const serviceClient = createServiceClient();

    let roomsQuery = serviceClient
      .from("rooms")
      .select("*")
      .eq("is_active", true)
      .gte("max_adults", adults)
      .gte("max_children", children);

    if (category !== "ALL") {
      roomsQuery = roomsQuery.eq("category", category);
    }

    const { data: rooms, error: roomsError } = await roomsQuery.order(
      "base_rate_paise",
      { ascending: true }
    );

    if (roomsError) {
      return NextResponse.json(
        { error: "Failed to fetch rooms" },
        { status: 500 }
      );
    }

    const nowIso = new Date().toISOString();
    const { data: conflicts } = await serviceClient
      .from("bookings")
      .select("room_id, status, lock_expires_at")
      .lt("check_in_date", checkOutDate)
      .gt("check_out_date", checkInDate)
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"]);

    const blockedRoomIds = new Set<string>();
    for (const b of conflicts ?? []) {
      if (b.status === "CONFIRMED" || b.status === "CHECKED_IN") {
        blockedRoomIds.add(b.room_id);
      } else if (
        b.status === "PENDING_PAYMENT" &&
        b.lock_expires_at &&
        b.lock_expires_at > nowIso
      ) {
        blockedRoomIds.add(b.room_id);
      }
    }

    const { data: seasonalRates } = await serviceClient
      .from("seasonal_pricing")
      .select("room_id, start_date, end_date, nightly_rate_paise")
      .lte("start_date", checkOutDate)
      .gte("end_date", checkInDate);

    const availableRooms = (rooms ?? [])
      .filter((room) => !blockedRoomIds.has(room.id))
      .map((room) => {
        const roomSeasons = (seasonalRates ?? []).filter(
          (s) => s.room_id === room.id
        );
        const pricing = calculateRoomPricing({
          baseRatePaise: room.base_rate_paise,
          weekendRatePaise: room.weekend_rate_paise,
          extraAdultRatePaise: room.extra_adult_rate_paise,
          adults,
          checkInDate,
          checkOutDate,
          seasonalRates: roomSeasons,
          discountEnabled: room.discount_enabled,
          discountPercent: room.discount_percent,
        });
        return {
          ...room,
          pricing,
        };
      });

    return NextResponse.json({ rooms: availableRooms });
  } catch (error) {
    console.error("[rooms/search]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
