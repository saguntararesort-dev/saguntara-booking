import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await context.params;
  const serviceClient = createServiceClient();

  const { data: bookings } = await serviceClient
    .from("bookings")
    .select("id, booking_code, check_in_date, check_out_date, status")
    .eq("room_id", roomId)
    .in("status", ["CONFIRMED", "CHECKED_IN"]);

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Saguntara Homestay//PMS//EN",
  ];

  for (const b of bookings ?? []) {
    const dtStart = b.check_in_date.replace(/-/g, "");
    const dtEnd = b.check_out_date.replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${b.id}@saguntara.homestay`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:Reserved (${b.booking_code})`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");

  return new NextResponse(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="room-${roomId}.ics"`,
    },
  });
}
