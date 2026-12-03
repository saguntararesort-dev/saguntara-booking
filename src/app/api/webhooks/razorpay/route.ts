import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyRazorpayWebhookSignature } from "@/services/razorpay";
import {
  buildWhatsAppConfirmationPayload,
  logWhatsAppNotification,
} from "@/services/notifications";
import type { PreferredLanguage } from "@/types/database";

interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
      };
    };
  };
}

function extractLanguageFromNotes(notes: string | null): PreferredLanguage {
  if (!notes) return "en";
  if (notes.includes("[lang:mr]")) return "mr";
  if (notes.includes("[lang:hi]")) return "hi";
  return "en";
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

  const isValid = verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    webhookSecret,
  });

  if (!isValid) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature" },
      { status: 400 }
    );
  }

  let eventData: RazorpayWebhookPayload;
  try {
    eventData = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json(
      { error: "Malformed webhook JSON" },
      { status: 400 }
    );
  }

  if (
    eventData.event !== "payment.captured" &&
    eventData.event !== "order.paid"
  ) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const payment = eventData.payload?.payment?.entity;
  const orderId = payment?.order_id;
  const paymentId = payment?.id;

  if (!orderId || !paymentId) {
    return NextResponse.json(
      { error: "Missing order_id or payment_id in webhook payload" },
      { status: 400 }
    );
  }

  const serviceClient = createServiceClient();

  const { data: booking, error: fetchError } = await serviceClient
    .from("bookings")
    .select(
      "id, booking_code, room_id, guest_name, guest_phone, check_in_date, check_out_date, room_total_paise, food_total_paise, discount_paise, advance_amount_paise, status, razorpay_payment_id, notes"
    )
    .eq("razorpay_order_id", orderId)
    .maybeSingle();

  if (fetchError || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (
    booking.status === "CONFIRMED" &&
    booking.razorpay_payment_id === paymentId
  ) {
    return NextResponse.json({ received: true, idempotent: true });
  }

  const finalBalancePaise = Math.max(
    0,
    booking.room_total_paise +
      booking.food_total_paise -
      booking.discount_paise -
      booking.advance_amount_paise
  );

  const { error: updateError } = await serviceClient
    .from("bookings")
    .update({
      status: "CONFIRMED",
      advance_paid_paise: booking.advance_amount_paise,
      final_balance_paise: finalBalancePaise,
      razorpay_payment_id: paymentId,
      lock_expires_at: null,
    })
    .eq("id", booking.id);

  if (updateError) {
    if (updateError.code === "23P01") {
      return NextResponse.json(
        { error: "Room already confirmed for overlapping dates" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to confirm booking" },
      { status: 500 }
    );
  }

  const { data: room } = await serviceClient
    .from("rooms")
    .select("name")
    .eq("id", booking.room_id)
    .maybeSingle();

  const language = extractLanguageFromNotes(booking.notes);
  const whatsappPayload = buildWhatsAppConfirmationPayload({
    bookingCode: booking.booking_code,
    guestName: booking.guest_name,
    guestPhone: booking.guest_phone,
    roomName: room?.name ?? "Homestay Room",
    checkInDate: booking.check_in_date,
    checkOutDate: booking.check_out_date,
    advancePaidPaise: booking.advance_amount_paise,
    balancePaise: finalBalancePaise,
    language,
  });

  await logWhatsAppNotification(whatsappPayload);

  return NextResponse.json({
    received: true,
    confirmed: true,
    bookingCode: booking.booking_code,
  });
}
