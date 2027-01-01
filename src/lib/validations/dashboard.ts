import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const safeTextRegex = /^[^<>`$;\\]*$/;

export const walkInBookingSchema = z
  .object({
    roomId: z.string().uuid("Invalid room ID").optional(),
    roomIds: z.array(z.string().uuid("Invalid room ID")).min(1).optional(),
    roomModes: z.record(z.string().uuid(), z.enum(["AC", "NON_AC"])).optional(),
    roomDates: z
      .record(
        z.string().uuid(),
        z.object({
          checkInDate: z.string().regex(isoDateRegex),
          checkOutDate: z.string().regex(isoDateRegex),
        })
      )
      .optional(),
    customerId: z.string().uuid("Invalid customer ID").optional(),
    checkInDate: z.string().regex(isoDateRegex),
    checkOutDate: z.string().regex(isoDateRegex),
    adults: z.number().int().min(1).max(30),
    children: z.number().int().min(0).max(20).default(0),
    extraMattressQty: z.number().int().min(0).max(10).default(0),
    driverStayIncluded: z.boolean().default(false),
    securityDepositPaise: z.number().int().min(0).max(10000000).default(0),
    guestName: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(safeTextRegex, "Disallowed characters in guest name"),
    guestPhone: z
      .string()
      .trim()
      .transform((val) => {
        const digits = val.replace(/[^0-9]/g, "");
        if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
        if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
        return digits;
      })
      .pipe(z.string().regex(/^[6-9]\d{9}$/, "Valid 10-digit mobile required")),
    guestEmail: z.string().trim().email().optional().or(z.literal("")),
    source: z.enum(["WALK_IN", "PHONE"]),
    bookingType: z.enum(["ADVANCE", "DIRECT_WALK_IN"]).default("ADVANCE"),
    paymentAction: z.enum(["RAZORPAY_LINK", "PAID_NOW", "WALK_IN_DIRECT"]).optional(),
    manualPaymentMode: z.enum(["UPI_QR", "CASH"]).optional(),
    manualAdvancePaise: z.number().int().min(0).max(10000000).optional(),
    collectHalfAdvance: z.boolean().default(true),
    notes: z
      .string()
      .trim()
      .max(500)
      .regex(safeTextRegex, "Disallowed characters in notes")
      .optional(),
  })
  .refine((d) => Boolean(d.roomId || (d.roomIds && d.roomIds.length > 0)), {
    message: "Select at least one room",
    path: ["roomIds"],
  })
  .refine((d) => d.checkOutDate > d.checkInDate, {
    message: "Check-out date must be after check-in date",
    path: ["checkOutDate"],
  });

export const createExpenseSchema = z.object({
  homestayId: z.string().uuid("Invalid homestay ID"),
  category: z.enum([
    "GROCERY",
    "SEAFOOD",
    "ELECTRICITY",
    "MAINTENANCE",
    "STAFF",
    "LAUNDRY",
    "OTHER",
  ]),
  description: z
    .string()
    .trim()
    .min(2)
    .max(200)
    .regex(safeTextRegex, "Disallowed characters in description"),
  amountPaise: z.number().int().positive("Amount must be positive"),
  expenseDate: z.string().regex(isoDateRegex, "Date must be YYYY-MM-DD"),
  vendorName: z.string().trim().max(120).regex(safeTextRegex).optional().or(z.literal("")),
  paymentStatus: z.enum(["PAID", "UDHARI_PENDING"]).default("PAID"),
});

export const markExpensePaidSchema = z.object({
  expenseId: z.string().uuid("Invalid expense ID"),
  paymentStatus: z.enum(["PAID", "UDHARI_PENDING"]).default("PAID"),
});

export const createProfitBucketSchema = z.object({
  name: z.string().trim().min(2).max(100).regex(safeTextRegex),
  category: z.enum([
    "EMI",
    "MAINTENANCE",
    "VENDOR_RESERVE",
    "OFF_SEASON",
    "INVESTMENT",
    "OWNER_DRAW",
  ]),
  monthlyTargetPaise: z.number().int().min(0).max(500000000).default(0),
  totalGoalPaise: z.number().int().min(0).max(500000000).default(0),
  priorityOrder: z.number().int().min(1).max(100).default(10),
});

export const bucketTransferSchema = z.object({
  bucketId: z.string().uuid("Invalid bucket ID"),
  amountPaise: z.number().int().positive().max(500000000),
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
  notes: z.string().trim().max(200).regex(safeTextRegex).optional(),
});

export const dateRangeSchema = z
  .object({
    startDate: z.string().regex(isoDateRegex),
    endDate: z.string().regex(isoDateRegex),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const editBookingSchema = z
  .object({
    guestName: z
      .string()
      .trim()
      .min(2, "Guest name must be at least 2 characters")
      .max(100)
      .regex(safeTextRegex, "Disallowed characters in guest name"),
    guestPhone: z
      .string()
      .trim()
      .transform((val) => {
        const digits = val.replace(/[^0-9]/g, "");
        if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
        if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
        return digits;
      })
      .pipe(z.string().regex(/^[6-9]\d{9}$/, "Valid 10-digit mobile required")),
    checkInDate: z.string().regex(isoDateRegex, "Invalid check-in date"),
    checkOutDate: z.string().regex(isoDateRegex, "Invalid check-out date"),
    roomIds: z.array(z.string().uuid("Invalid room ID")).min(1, "Select at least one room"),
    roomModes: z.record(z.string().uuid("Invalid room ID"), z.enum(["AC", "NON_AC"])).optional(),
    advancePaidPaise: z.number().int().min(0).max(10000000),
    editReason: z
      .string()
      .trim()
      .max(300)
      .regex(safeTextRegex, "Disallowed characters in reason")
      .optional(),
  })
  .refine((d) => d.checkOutDate > d.checkInDate, {
    message: "Check-out date must be after check-in date",
    path: ["checkOutDate"],
  });
