import { describe, expect, it } from "vitest";
import { createOrderSchema } from "@/lib/validations/booking";
import { createFoodOrderSchema } from "@/lib/validations/food";
import { createExpenseSchema } from "@/lib/validations/dashboard";

describe("Zod SQLi & XSS input rejection", () => {
  const validBooking = {
    roomId: "00000000-0000-0000-0000-000000000101",
    checkInDate: "2026-12-20",
    checkOutDate: "2026-12-22",
    adults: 2,
    children: 0,
    guestName: "Aarav Sawant",
    guestPhone: "9876543210",
    guestEmail: "aarav@example.com",
    preferredLanguage: "mr" as const,
    policyAccepted: true as const,
    idempotencyKey: "idem_key_123456",
  };

  it("rejects XSS script tags in guestName and notes", () => {
    const xssName = createOrderSchema.safeParse({
      ...validBooking,
      guestName: "<script>alert(1)</script>",
    });
    expect(xssName.success).toBe(false);

    const xssNotes = createOrderSchema.safeParse({
      ...validBooking,
      notes: "Need extra pillow <img src=x onerror=alert(1)>",
    });
    expect(xssNotes.success).toBe(false);
  });

  it("rejects SQL injection payloads in guestName, idempotencyKey, and expense description", () => {
    const sqliName = createOrderSchema.safeParse({
      ...validBooking,
      guestName: "Robert'; DROP TABLE bookings;--",
    });
    expect(sqliName.success).toBe(false);

    const sqliIdem = createOrderSchema.safeParse({
      ...validBooking,
      idempotencyKey: "abc' OR '1'='1",
    });
    expect(sqliIdem.success).toBe(false);

    const sqliExpense = createExpenseSchema.safeParse({
      homestayId: "00000000-0000-0000-0000-000000000001",
      category: "SEAFOOD",
      description: "Fish; DELETE FROM expenses;--",
      amountPaise: 50000,
      expenseDate: "2026-12-03",
    });
    expect(sqliExpense.success).toBe(false);
  });

  it("rejects XSS payloads in custom food order requests", () => {
    const xssFood = createFoodOrderSchema.safeParse({
      bookingId: "00000000-0000-0000-0000-000000000201",
      quantity: 2,
      mealSlot: "DINNER",
      scheduledFor: "2026-12-20T14:00:00.000Z",
      isCustomRequest: true,
      customItemName: "<script>fetch('evil')</script>",
    });
    expect(xssFood.success).toBe(false);
  });
});
