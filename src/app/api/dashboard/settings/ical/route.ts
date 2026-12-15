import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { icalSyncSchema } from "@/lib/validations/settings";
import { createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";

function parseIcalEvents(icsText: string) {
  const events: Array<{
    uid: string;
    summary: string;
    startDate: string;
    endDate: string;
  }> = [];

  const blocks = icsText.split("BEGIN:VEVENT");
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i].split("END:VEVENT")[0] ?? "";
    const uidMatch = block.match(/UID:([^\r\n]+)/i);
    const summaryMatch = block.match(/SUMMARY:([^\r\n]+)/i);
    const startMatch = block.match(/DTSTART(?:;[^:]*)?:(\d{8})/i);
    const endMatch = block.match(/DTEND(?:;[^:]*)?:(\d{8})/i);

    if (startMatch && endMatch) {
      const s = startMatch[1];
      const e = endMatch[1];
      const startDate = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
      const endDate = `${e.slice(0, 4)}-${e.slice(4, 6)}-${e.slice(6, 8)}`;
      if (endDate > startDate) {
        events.push({
          uid: (uidMatch?.[1] ?? `${startDate}-${endDate}-${i}`).trim(),
          summary: (summaryMatch?.[1] ?? "OTA Blocked").trim(),
          startDate,
          endDate,
        });
      }
    }
  }
  return events;
}

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = icalSyncSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid iCal sync payload" },
      { status: 400 }
    );
  }

  const { homestayId, roomId, source, icalUrl } = parsed.data;
  let icsText = "";
  try {
    const res = await fetch(icalUrl, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Failed to fetch iCal feed (${res.status})` },
        { status: 400 }
      );
    }
    icsText = await res.text();
  } catch {
    return NextResponse.json(
      { error: "Could not reach iCal feed URL" },
      { status: 400 }
    );
  }

  const events = parseIcalEvents(icsText);
  const serviceClient = createServiceClient();

  if (events.length > 0) {
    await serviceClient.from("external_calendar_blocks").upsert(
      events.map((ev) => ({
        homestay_id: homestayId,
        room_id: roomId,
        source,
        external_uid: ev.uid,
        summary: ev.summary,
        start_date: ev.startDate,
        end_date: ev.endDate,
      })),
      { onConflict: "room_id,external_uid" }
    );
  }

  await writeAuditLog({
    homestayId,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "ICAL_SYNC",
    entityType: "room",
    entityId: roomId,
    reason: `Synced ${events.length} external ${source} calendar blocks`,
    metadata: { icalUrl, importedCount: events.length },
  });

  return NextResponse.json({ synced: true, importedCount: events.length });
}
