import type { PreferredLanguage } from "@/types/database";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatInr } from "@/services/pricing";

export interface WhatsAppConfirmationInput {
  bookingCode: string;
  guestName: string;
  guestPhone: string;
  roomName: string;
  checkInDate: string;
  checkOutDate: string;
  advancePaidPaise: number;
  balancePaise: number;
  language: PreferredLanguage;
}

export interface WhatsAppPayload {
  to: string;
  language: PreferredLanguage;
  bookingCode: string;
  message: string;
}

export function buildWhatsAppConfirmationPayload(
  input: WhatsAppConfirmationInput
): WhatsAppPayload {
  const advanceFormatted = formatInr(input.advancePaidPaise);
  const balanceFormatted = formatInr(input.balancePaise);
  const checkIn = formatDateDDMMYYYY(input.checkInDate);
  const checkOut = formatDateDDMMYYYY(input.checkOutDate);

  let message: string;

  if (input.language === "mr") {
    message = `नमस्कार ${input.guestName}, सागुनतारा होमस्टेमध्ये आपले स्वागत आहे! तुमची बुकिंग (${input.bookingCode}) कन्फर्म झाली आहे. खोली: ${input.roomName}, चेक-इन: ${checkIn}, चेक-आउट: ${checkOut}. ५०% अ‍ॅडव्हान्स जमा: ${advanceFormatted}. उर्वरित रक्कम (चेक-इन वेळी): ${balanceFormatted}. मालवणी जेवणाची ऑर्डर किमान १५ तास आधी द्यावी.`;
  } else if (input.language === "hi") {
    message = `नमस्ते ${input.guestName}, सागुनतारा होमस्टे में आपका स्वागत है! आपकी बुकिंग (${input.bookingCode}) कन्फर्म हो गई है। कमरा: ${input.roomName}, चेक-इन: ${checkIn}, चेक-आउट: ${checkOut}। 50% एडवांस भुगतान: ${advanceFormatted}। शेष राशि (चेक-इन पर): ${balanceFormatted}। कृपया मालवणी भोजन का ऑर्डर कम से कम 15 घंटे पहले दें।`;
  } else {
    message = `Namaste ${input.guestName}, welcome to Saguntara Homestay! Your booking (${input.bookingCode}) is CONFIRMED. Room: ${input.roomName}, Check-in: ${checkIn}, Check-out: ${checkOut}. 50% Advance Paid: ${advanceFormatted}. Balance at Check-in: ${balanceFormatted}. Please place Malvani food orders at least 15 hours in advance.`;
  }

  return {
    to: input.guestPhone,
    language: input.language,
    bookingCode: input.bookingCode,
    message,
  };
}

export async function logWhatsAppNotification(
  payload: WhatsAppPayload
): Promise<void> {
  console.info("[WhatsApp Confirmation]", JSON.stringify(payload));
}
