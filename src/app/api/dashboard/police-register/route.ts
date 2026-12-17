import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/services/audit";
import {
  formatPoliceRegisterCsv,
  type PoliceRegisterRow,
} from "@/services/billing";

const kycEntrySchema = z.object({
  bookingId: z.string().uuid(),
  kycId: z.string().uuid().optional(),
  idType: z.enum(["AADHAAR", "PASSPORT", "DRIVING_LICENSE", "VOTER_ID"]),
  idNumber: z.string().trim().min(4).max(32),
  idHolderName: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(1).max(80).default("Sindhudurg"),
  state: z.string().trim().min(1).max(80).default("Maharashtra"),
  age: z.number().int().min(1).max(120).default(30),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).default("MALE"),
  comingFrom: z.string().trim().min(1).max(120).default("Mumbai"),
  goingTo: z.string().trim().min(1).max(120).default("Home"),
  purposeOfVisit: z.string().trim().min(2).max(120).default("Tourism"),
  mismatchAction: z
    .enum(["NONE", "CONFIRM_ACCOMPANYING", "SYNC_TO_BOOKING"])
    .default("NONE"),
});

function maskIdNumber(raw: string): string {
  const clean = raw.replace(/\s+/g, "");
  if (clean.length <= 4) return clean;
  return `${"X".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "json";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_kyc_police")
    .select(
      "id, full_name, age, gender, phone, address, city, state, nationality, id_type, id_number_masked, id_holder_name, check_in_date, verification_status, name_mismatch_warning, coming_from, going_to, purpose_of_visit, created_at, bookings(booking_code, check_in_date, check_out_date, rooms(room_number))"
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to fetch police register" },
      { status: 500 }
    );
  }

  const rows: PoliceRegisterRow[] = (data ?? []).map((entry) => {
    const booking = Array.isArray(entry.bookings)
      ? entry.bookings[0]
      : entry.bookings;
    const room =
      booking && "rooms" in booking
        ? Array.isArray(booking.rooms)
          ? booking.rooms[0]
          : booking.rooms
        : null;

    return {
      bookingCode: booking?.booking_code ?? "",
      roomNumber: room?.room_number ?? "",
      checkInDate: entry.check_in_date ?? booking?.check_in_date ?? "",
      checkOutDate: booking?.check_out_date ?? "",
      fullName: entry.full_name,
      age: entry.age,
      gender: entry.gender,
      phone: entry.phone,
      address: entry.address,
      city: entry.city,
      state: entry.state,
      nationality: entry.nationality,
      idType: entry.id_type,
      idNumberMasked: entry.id_number_masked,
      idHolderName: entry.id_holder_name ?? entry.full_name,
      verificationStatus: entry.verification_status ?? "PENDING",
      nameMismatchWarning: Boolean(entry.name_mismatch_warning),
      comingFrom: entry.coming_from,
      goingTo: entry.going_to,
      purposeOfVisit: entry.purpose_of_visit,
    };
  });

  if (format === "csv") {
    const csv = formatPoliceRegisterCsv(rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="police-guest-register-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = kycEntrySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid Police Register KYC payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const serviceClient = createServiceClient();

  const { data: booking } = await serviceClient
    .from("bookings")
    .select("id, homestay_id, guest_name, guest_phone, check_in_date")
    .eq("id", input.bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const namesDiffer =
    input.idHolderName.trim().toLowerCase() !==
    booking.guest_name.trim().toLowerCase();

  let verificationStatus: "PENDING" | "VERIFIED" | "FLAGGED" = "VERIFIED";
  let nameMismatchWarning = false;

  if (namesDiffer) {
    if (input.mismatchAction === "SYNC_TO_BOOKING") {
      await serviceClient
        .from("bookings")
        .update({
          guest_name: input.idHolderName.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", booking.id);

      await writeAuditLog({
        homestayId: booking.homestay_id,
        actorId: auth.userId,
        actorRole: auth.role,
        action: "KYC_SYNC_BOOKING_NAME",
        entityType: "booking",
        entityId: booking.id,
        reason: `Synced primary guest name from "${booking.guest_name}" to "${input.idHolderName.trim()}"`,
      });

      nameMismatchWarning = false;
      verificationStatus = "VERIFIED";
    } else if (input.mismatchAction === "CONFIRM_ACCOMPANYING") {
      nameMismatchWarning = true;
      verificationStatus = "VERIFIED";
    } else {
      nameMismatchWarning = true;
      verificationStatus = "FLAGGED";
    }
  }

  const masked = maskIdNumber(input.idNumber);
  const kycPayload = {
    booking_id: booking.id,
    full_name: input.idHolderName.trim(),
    id_holder_name: input.idHolderName.trim(),
    age: input.age,
    gender: input.gender,
    phone: booking.guest_phone,
    address: input.address,
    city: input.city,
    state: input.state,
    nationality: "Indian",
    id_type: input.idType,
    id_number_masked: masked,
    check_in_date: booking.check_in_date,
    verification_status: verificationStatus,
    name_mismatch_warning: nameMismatchWarning,
    coming_from: input.comingFrom,
    going_to: input.goingTo,
    purpose_of_visit: input.purposeOfVisit,
    verified_by: auth.userId,
  };

  if (input.kycId) {
    const { data, error } = await serviceClient
      .from("guest_kyc_police")
      .update(kycPayload)
      .eq("id", input.kycId)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ kyc: data });
  }

  const { data, error } = await serviceClient
    .from("guest_kyc_police")
    .insert(kycPayload)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ kyc: data }, { status: 201 });
}
