import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import {
  formatPoliceRegisterCsv,
  type PoliceRegisterRow,
} from "@/services/billing";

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
