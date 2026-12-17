import { createClient } from "@/lib/supabase/server";
import PoliceRegisterClient, {
  type ActiveBookingKycItem,
} from "@/components/dashboard/PoliceRegisterClient";
import type { PoliceRegisterRow } from "@/services/billing";

export const dynamic = "force-dynamic";

export default async function PoliceRegisterPage() {
  const supabase = await createClient();

  const [{ data: kycRows }, { data: activeBookings }] = await Promise.all([
    supabase
      .from("guest_kyc_police")
      .select(
        "id, booking_id, full_name, age, gender, phone, address, city, state, nationality, id_type, id_number_masked, id_holder_name, check_in_date, verification_status, name_mismatch_warning, coming_from, going_to, purpose_of_visit, bookings(booking_code, check_in_date, check_out_date, rooms(room_number))"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, rooms(room_number, name)"
      )
      .in("status", ["CONFIRMED", "CHECKED_IN"])
      .eq("is_archived", false)
      .order("check_in_date", { ascending: true })
      .limit(50),
  ]);

  const kycByBooking = new Map(
    (kycRows ?? []).map((k) => [k.booking_id, k])
  );

  const activeGuests: ActiveBookingKycItem[] = (activeBookings ?? []).map(
    (b) => {
      const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
      const existingKyc = kycByBooking.get(b.id);
      return {
        bookingId: b.id,
        bookingCode: b.booking_code,
        bookingGuestName: b.guest_name,
        guestPhone: b.guest_phone,
        roomNumber: room?.room_number ?? "",
        roomName: room?.name ?? "Room",
        checkInDate: b.check_in_date,
        checkOutDate: b.check_out_date,
        status: b.status,
        existingKyc: existingKyc
          ? {
              id: existingKyc.id,
              idType: existingKyc.id_type,
              idNumberMasked: existingKyc.id_number_masked,
              idHolderName:
                existingKyc.id_holder_name ?? existingKyc.full_name,
              address: existingKyc.address,
              city: existingKyc.city,
              state: existingKyc.state,
              age: existingKyc.age,
              gender: existingKyc.gender,
              comingFrom: existingKyc.coming_from,
              goingTo: existingKyc.going_to,
              purposeOfVisit: existingKyc.purpose_of_visit,
              verificationStatus: existingKyc.verification_status ?? "PENDING",
              nameMismatchWarning: Boolean(existingKyc.name_mismatch_warning),
            }
          : null,
      };
    }
  );

  const rows: PoliceRegisterRow[] = (kycRows ?? []).map((entry) => {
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

  return <PoliceRegisterClient rows={rows} activeGuests={activeGuests} />;
}
