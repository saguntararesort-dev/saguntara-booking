import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const safeTextRegex = /^[^<>`$;\\]*$/;

export const createOrderSchema = z
  .object({
    roomId: z.string().uuid("Invalid room ID"),
    selectedMode: z.enum(["AC", "NON_AC"]).optional(),
    checkInDate: z
      .string()
      .regex(isoDateRegex, "Check-in date must be YYYY-MM-DD"),
    checkOutDate: z
      .string()
      .regex(isoDateRegex, "Check-out date must be YYYY-MM-DD"),
    adults: z.number().int().min(1).max(10),
    children: z.number().int().min(0).max(10).default(0),
    guestName: z
      .string()
      .trim()
      .min(2, "Guest name is required")
      .max(100)
      .regex(safeTextRegex, "Guest name contains disallowed characters"),
    guestPhone: z
      .string()
      .trim()
      .regex(
        /^(\+91)?[6-9]\d{9}$/,
        "Enter a valid 10-digit Indian mobile number"
      ),
    guestEmail: z.string().trim().email("Invalid email").optional().or(z.literal("")),
    preferredLanguage: z.enum(["en", "hi", "mr"]).default("en"),
    idempotencyKey: z
      .string()
      .trim()
      .min(8, "Idempotency key is required")
      .max(128)
      .regex(/^[a-zA-Z0-9_-]+$/, "Invalid idempotency key format"),
    notes: z
      .string()
      .trim()
      .max(500)
      .regex(safeTextRegex, "Notes contain disallowed characters")
      .optional(),
    policyAccepted: z.literal(true, {
      errorMap: () => ({
        message: "You must accept the Booking, Food, and Cancellation Policies.",
      }),
    }),
  })
  .refine((data) => data.checkOutDate > data.checkInDate, {
    message: "Check-out date must be after check-in date",
    path: ["checkOutDate"],
  });

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const roomSearchSchema = z
  .object({
    checkInDate: z.string().regex(isoDateRegex),
    checkOutDate: z.string().regex(isoDateRegex),
    adults: z.coerce.number().int().min(1).max(10).default(2),
    children: z.coerce.number().int().min(0).max(10).default(0),
    category: z.enum(["ALL", "AC", "NON_AC"]).default("ALL"),
  })
  .refine((data) => data.checkOutDate > data.checkInDate, {
    message: "Check-out date must be after check-in date",
    path: ["checkOutDate"],
  });
