import type { PreferredLanguage } from "@/types/database";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";

export type WhatsAppTriggerType =
  | "BOOKING_CONFIRMED"
  | "FOOD_PREORDER_REMINDER"
  | "NEXT_DAY_NASHTA_PROMPT"
  | "FINAL_PDF_BILL"
  | "POST_CHECKOUT_REVIEW";

export interface WhatsAppMessagePayload {
  trigger: WhatsAppTriggerType;
  toPhone: string;
  language: PreferredLanguage;
  text: string;
}

export function buildAutomatedWhatsAppMessage(params: {
  trigger: WhatsAppTriggerType;
  guestName: string;
  guestPhone: string;
  bookingCode: string;
  roomLabel?: string;
  checkInDate?: string;
  checkOutDate?: string;
  amountPaise?: number;
  googleReviewUrl?: string | null;
  language?: PreferredLanguage;
}): WhatsAppMessagePayload {
  const lang = params.language ?? "en";
  const amount =
    params.amountPaise !== undefined ? formatInr(params.amountPaise) : "";
  const dates =
    params.checkInDate && params.checkOutDate
      ? `${formatDateDDMMYYYY(params.checkInDate)} to ${formatDateDDMMYYYY(params.checkOutDate)}`
      : "";

  let text = "";

  if (params.trigger === "BOOKING_CONFIRMED") {
    text =
      lang === "mr"
        ? `नमस्कार ${params.guestName}! सगुनतारा होमस्टे बुकिंग ${params.bookingCode} (${dates}) पक्की झाली आहे. आगाऊ रक्कम: ${amount}.`
        : lang === "hi"
          ? `नमस्ते ${params.guestName}! सगुणतारा होमस्टे बुकिंग ${params.bookingCode} (${dates}) कन्फर्म हो गई है। अग्रिम भुगतान: ${amount}.`
          : `Namaste ${params.guestName}! Your Saguntara Homestay booking ${params.bookingCode} (${dates}) is CONFIRMED. Advance paid: ${amount}.`;
  } else if (params.trigger === "FOOD_PREORDER_REMINDER") {
    text =
      lang === "mr"
        ? `${params.guestName}, मालवणी जेवणाची ऑर्डर आगमनाच्या किमान १५ तास आधी (खास विनंती २४ तास आधी) /my-bookings वर द्या.`
        : lang === "hi"
          ? `${params.guestName}, कृपया आगमन से कम से कम 15 घंटे पहले (कस्टम 24 घंटे) /my-bookings पर मालवणी भोजन प्री-ऑर्डर करें।`
          : `Hi ${params.guestName}, reminder to pre-order your fresh Malvani meals on /my-bookings (15h standard / 24h custom notice).`;
  } else if (params.trigger === "NEXT_DAY_NASHTA_PROMPT") {
    text =
      lang === "mr"
        ? `शुभ संध्या ${params.guestName}! उद्याच्या सकाळच्या मालवणी नाश्त्याची (घावणे/आंबोळी/पोहे) ऑर्डर आज संध्याकाळी सांगा.`
        : lang === "hi"
          ? `शुभ संध्या ${params.guestName}! कृपया कल सुबह के मालवणी नाश्ते (घावणे/कांदा पोहा) का ऑर्डर अभी बताएं।`
          : `Good evening ${params.guestName}! Please let our staff know your Malvani Nashta preference for tomorrow morning.`;
  } else if (params.trigger === "FINAL_PDF_BILL") {
    text =
      lang === "mr"
        ? `धन्यवाद ${params.guestName}! तुमचे अंतिम बिल (${params.bookingCode}, ${amount}) तयार आहे.`
        : lang === "hi"
          ? `धन्यवाद ${params.guestName}! आपका अंतिम बिल (${params.bookingCode}, ${amount}) तैयार है।`
          : `Thank you for staying with us, ${params.guestName}! Your final folio invoice for ${params.bookingCode} (${amount}) is settled.`;
  } else {
    const reviewLink =
      params.googleReviewUrl || "https://saguntara-homestay.vercel.app";
    text =
      lang === "mr"
        ? `सगुनतारा होमस्टे ला भेट दिल्याबद्दल धन्यवाद ${params.guestName}! तुमचा अनुभव येथे शेअर करा: ${reviewLink}`
        : lang === "hi"
          ? `सगुणतारा होमस्टे में रुकने के लिए धन्यवाद ${params.guestName}! कृपया अपना रिव्यू दें: ${reviewLink}`
          : `Thank you for visiting Saguntara Homestay, ${params.guestName}! We'd love your Google review: ${reviewLink}`;
  }

  return {
    trigger: params.trigger,
    toPhone: params.guestPhone,
    language: lang,
    text,
  };
}

export async function sendWhatsAppMessage(
  payload: WhatsAppMessagePayload
): Promise<{ sent: boolean }> {
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
  if (!webhookUrl) {
    console.info("[WhatsApp Mock]", payload.trigger, payload.toPhone);
    return { sent: false };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { sent: res.ok };
  } catch {
    return { sent: false };
  }
}
