import { z } from "zod";

const safeTextRegex = /^[^<>`$;\\]*$/;

export const homestaySettingsSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120).regex(safeTextRegex),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, or hyphens"),
  address: z.string().trim().min(4).max(250).regex(safeTextRegex),
  phone: z.string().trim().min(8).max(20).regex(/^[+0-9\s-]+$/),
  email: z.string().trim().email().optional().or(z.literal("")),
  checkInTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  checkOutTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  foodRulesEn: z.string().trim().min(5).max(1000).regex(safeTextRegex),
  foodRulesHi: z.string().trim().min(5).max(1000).regex(safeTextRegex),
  foodRulesMr: z.string().trim().min(5).max(1000).regex(safeTextRegex),
  bookingPolicy: z.string().trim().min(5).max(2000).regex(safeTextRegex).optional(),
  cancellationPolicy: z.string().trim().min(5).max(2000).regex(safeTextRegex).optional(),
  termsText: z.string().trim().min(5).max(2000).regex(safeTextRegex).optional(),
});

export const createRoomSchema = z.object({
  homestayId: z.string().uuid("Save homestay profile first"),
  name: z.string().trim().min(2).max(100).regex(safeTextRegex),
  roomNumber: z.string().trim().min(1).max(20).regex(/^[a-zA-Z0-9-]+$/),
  category: z.enum(["AC", "NON_AC"]),
  baseRatePaise: z.number().int().positive(),
  allowAcSwitch: z.boolean().default(true),
  nonAcRatePaise: z.number().int().positive().nullable().optional(),
  extraAdultRatePaise: z.number().int().min(0).default(0),
  maxAdults: z.number().int().min(1).max(10),
  maxChildren: z.number().int().min(0).max(10),
  amenities: z.array(z.string().trim().min(1).max(40).regex(safeTextRegex)).default([]),
  description: z.string().trim().max(500).regex(safeTextRegex).optional(),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
});

export const updateRoomSchema = z.object({
  roomId: z.string().uuid(),
  isActive: z.boolean().optional(),
  name: z.string().trim().min(2).max(100).regex(safeTextRegex).optional(),
  category: z.enum(["AC", "NON_AC"]).optional(),
  baseRatePaise: z.number().int().positive().optional(),
  allowAcSwitch: z.boolean().optional(),
  nonAcRatePaise: z.number().int().positive().nullable().optional(),
  amenities: z.array(z.string().trim().min(1).max(40).regex(safeTextRegex)).optional(),
  imageUrl: z.string().trim().url().nullable().optional().or(z.literal("")),
});

export const createMenuItemSchema = z.object({
  homestayId: z.string().uuid("Save homestay profile first"),
  nameEn: z.string().trim().min(2).max(120).regex(safeTextRegex),
  nameHi: z.string().trim().min(2).max(120).regex(safeTextRegex),
  nameMr: z.string().trim().min(2).max(120).regex(safeTextRegex),
  descriptionEn: z.string().trim().max(300).regex(safeTextRegex).optional(),
  category: z.enum(["FISH", "CHICKEN", "VEG", "MALVANI_NASHTA"]),
  pricePaise: z.number().int().min(0),
});

export const toggleMenuItemSchema = z.object({
  menuItemId: z.string().uuid(),
  isAvailable: z.boolean(),
});

export const posAddItemSchema = z.object({
  bookingId: z.string().uuid(),
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20).default(1),
  mealSlot: z.enum(["BREAKFAST", "LUNCH", "DINNER"]).default("LUNCH"),
});

export const posCheckoutSchema = z.object({
  bookingId: z.string().uuid(),
  discountPaise: z.number().int().min(0).default(0),
});

export const posUpdateBillSchema = z.object({
  bookingId: z.string().uuid(),
  roomTotalPaise: z.number().int().min(0).optional(),
  discountPaise: z.number().int().min(0).optional(),
  advancePaidPaise: z.number().int().min(0).optional(),
});

export const posCustomItemSchema = z.object({
  bookingId: z.string().uuid(),
  itemName: z.string().trim().min(2).max(100).regex(safeTextRegex),
  unitPricePaise: z.number().int().min(0),
  quantity: z.number().int().min(1).max(20).default(1),
  mealSlot: z.enum(["BREAKFAST", "LUNCH", "DINNER"]).default("LUNCH"),
});

export const posRemoveItemSchema = z.object({
  bookingId: z.string().uuid(),
  orderId: z.string().uuid(),
});

export const createMediaSchema = z.object({
  homestayId: z.string().uuid("Save homestay profile first"),
  category: z.enum(["ROOMS", "BATHROOM", "BALCONY", "BEACH", "KITCHEN", "VIDEO"]),
  mediaType: z.enum(["PHOTO", "VIDEO"]),
  title: z.string().trim().min(2).max(120).regex(safeTextRegex),
  subtitle: z.string().trim().max(200).regex(safeTextRegex).optional(),
  mediaUrl: z.string().trim().url("Enter a valid http(s) URL"),
});

export const toggleMediaSchema = z.object({
  mediaId: z.string().uuid(),
  isActive: z.boolean(),
});
