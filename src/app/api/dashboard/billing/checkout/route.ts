import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { posCheckoutSchema } from "@/lib/validations/settings";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = posCheckoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid checkout payload" },
      { status: 400 }
    );
  }

  const { bookingId, discountPaise } = parsed.data;
  const serviceClient = createServiceClient();

  const { data: booking } = await serviceClient
    .from("bookings")
    .select("id, room_total_paise, food_total_paise, advance_paid_paise")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const finalBalancePaise = Math.max(
    0,
    booking.room_total_paise +
      booking.food_total_paise -
      discountPaise -
      booking.advance_paid_paise
  );

  const { data: updated, error } = await serviceClient
    .from("bookings")
    .update({
      discount_paise: discountPaise,
      final_balance_paise: finalBalancePaise,
      status: "CHECKED_OUT",
    })
    .eq("id", booking.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to complete checkout" },
      { status: 500 }
    );
  }

  return NextResponse.json({ booking: updated });
}
