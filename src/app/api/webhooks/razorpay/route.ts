import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyRazorpayWebhookSignature } from "@/services/razorpay";
import {
  buildWhatsAppConfirmationPayload,
  logWhatsAppNotification,
} from "@/services/notifications";
import type { Json, PreferredLanguage } from "@/types/database";

interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        notes?: Record<string, string>;
      };
    };
    payment_link?: {
      entity?: {
        id?: string;
        amount_paid?: number;
        reference_id?: string;
        notes?: Record<string, string>;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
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
  const eventId = request.headers.get("x-razorpay-event-id");
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

  const isValid = verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    webhookSecret,
  });

  if (!isValid) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature" },
      { status: 401 }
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

  const serviceClient = createServiceClient();

  // Deduplicate Razorpay webhook retries via x-razorpay-event-id
  if (eventId) {
    const { data: existingEvent } = await serviceClient
      .from("webhook_events")
      .select("event_id")
      .eq("event_id", eventId)
      .maybeSingle();

    if (existingEvent) {
      return NextResponse.json({ received: true, duplicate: true });
    }
  }

  // Handle Refund Webhooks (refund.processed / refund.failed)
  if (
    eventData.event === "refund.processed" ||
    eventData.event === "refund.failed"
  ) {
    const refundEntity = eventData.payload?.refund?.entity;
    const refundId = refundEntity?.id;
    const paymentId = refundEntity?.payment_id;
    if (paymentId) {
      const nextStatus =
        eventData.event === "refund.processed" ? "PROCESSED" : "FAILED";
      const { data: bk } = await serviceClient
        .from("bookings")
        .update({
          refund_status: nextStatus,
          razorpay_refund_id: refundId ?? null,
        })
        .eq("razorpay_payment_id", paymentId)
        .select("id, refund_amount_paise")
        .maybeSingle();

      if (bk && nextStatus === "PROCESSED") {
        await serviceClient.from("payments").insert({
          booking_id: bk.id,
          payment_type: "REFUND",
          mode: "RAZORPAY_ONLINE",
          base_amount_paise: -Math.abs(
            refundEntity?.amount ?? bk.refund_amount_paise
          ),
          convenience_fee_paise: 0,
          gross_amount_paise: -Math.abs(
            refundEntity?.amount ?? bk.refund_amount_paise
          ),
          razorpay_payment_id: paymentId,
          razorpay_refund_id: refundId ?? null,
          notes: "Razorpay refund processed",
        });
      }
    }

    if (eventId) {
      await serviceClient.from("webhook_events").insert({
        event_id: eventId,
        event_type: eventData.event,
        payload: eventData as unknown as Json,
      });
    }
    return NextResponse.json({ received: true, refundSynced: true });
  }

  if (eventData.event === "payment_link.paid") {
    const linkEntity = eventData.payload?.payment_link?.entity;
    const paymentEntity = eventData.payload?.payment?.entity;
    const linkId = linkEntity?.id ?? null;
    const paymentId = paymentEntity?.id ?? null;
    const orderId = paymentEntity?.order_id ?? null;
    const bookingIdFromNotes = linkEntity?.notes?.booking_id ?? null;
    const amountPaise =
      linkEntity?.amount_paid ?? paymentEntity?.amount ?? 0;

    if (!bookingIdFromNotes && !linkId) {
      return NextResponse.json(
        { error: "Missing payment link reference" },
        { status: 400 }
      );
    }

    let resolvedBookingId = bookingIdFromNotes;
    if (!resolvedBookingId && linkId) {
      const { data: existingPay } = await serviceClient
        .from("payments")
        .select("booking_id")
        .eq("razorpay_payment_link_id", linkId)
        .maybeSingle();
      resolvedBookingId = existingPay?.booking_id ?? null;
    }

    if (!resolvedBookingId) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const { data: rpcResult, error: rpcError } = await serviceClient.rpc(
      "confirm_razorpay_payment_atomic",
      {
        p_booking_id: resolvedBookingId,
        p_amount_paise: amountPaise,
        p_razorpay_order_id: orderId,
        p_razorpay_payment_id: paymentId,
        p_razorpay_link_id: linkId,
        p_webhook_event_id: eventId,
      }
    );

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 500 });
    }

    if (eventId) {
      await serviceClient.from("webhook_events").insert({
        event_id: eventId,
        event_type: eventData.event,
        payload: eventData as unknown as Json,
      });
    }

    return NextResponse.json({
      received: true,
      paymentLinkConfirmed: true,
      result: rpcResult,
    });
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

  const { data: booking, error: fetchError } = await serviceClient
    .from("bookings")
    .select(
      "id, booking_code, room_id, guest_name, guest_phone, check_in_date, check_out_date, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_amount_paise, advance_paid_paise, convenience_fee_paise, status, bill_status, razorpay_payment_id, notes"
    )
    .eq("razorpay_order_id", orderId)
    .maybeSingle();

  if (fetchError || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (booking.razorpay_payment_id === paymentId) {
    return NextResponse.json({ received: true, idempotent: true });
  }

  const isBalanceSettlement =
    payment?.notes?.paymentType === "BALANCE" ||
    booking.status === "CONFIRMED" ||
    booking.status === "CHECKED_IN";

  if (isBalanceSettlement) {
    if (booking.bill_status === "FINALIZED") {
      return NextResponse.json({ received: true, idempotent: true });
    }

    const baseBalancePaise = Math.max(
      0,
      booking.room_total_paise +
        booking.food_total_paise +
        (booking.extra_charges_paise ?? 0) -
        booking.discount_paise -
        booking.advance_paid_paise
    );
    const grossPaidPaise = payment?.amount ?? baseBalancePaise;
    const feePaise = Math.max(0, grossPaidPaise - baseBalancePaise);

    await serviceClient
      .from("bookings")
      .update({
        status: "CHECKED_OUT",
        bill_status: "FINALIZED",
        advance_paid_paise: booking.advance_paid_paise + baseBalancePaise,
        final_balance_paise: 0,
        razorpay_payment_id: paymentId,
        bill_updated_at: new Date().toISOString(),
      })
      .eq("id", booking.id);

    await serviceClient.from("payments").insert({
      booking_id: booking.id,
      payment_type: "BALANCE",
      mode: "RAZORPAY_ONLINE",
      base_amount_paise: baseBalancePaise,
      convenience_fee_paise: feePaise,
      gross_amount_paise: grossPaidPaise,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      notes: "POS balance settlement via Razorpay",
    });

    if (eventId) {
      await serviceClient.from("webhook_events").insert({
        event_id: eventId,
        event_type: eventData.event,
        payload: eventData as unknown as Json,
      });
    }

    return NextResponse.json({
      received: true,
      balanceSettled: true,
      bookingCode: booking.booking_code,
    });
  }

  const finalBalancePaise = Math.max(
    0,
    booking.room_total_paise +
      booking.food_total_paise +
      (booking.extra_charges_paise ?? 0) -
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

  // Record immutable ADVANCE payment in Folio ledger
  await serviceClient.from("payments").insert({
    booking_id: booking.id,
    payment_type: "ADVANCE",
    mode: "RAZORPAY_ONLINE",
    base_amount_paise: booking.advance_amount_paise,
    convenience_fee_paise: booking.convenience_fee_paise,
    gross_amount_paise:
      booking.advance_amount_paise + booking.convenience_fee_paise,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    notes: "50% online advance via Razorpay",
  });

  if (eventId) {
    await serviceClient.from("webhook_events").insert({
      event_id: eventId,
      event_type: eventData.event,
      payload: eventData as unknown as Json,
    });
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
