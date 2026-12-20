import { z } from "zod";

const safeTextRegex = /^[^<>`$\\]*$/;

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
  tagline: z.string().trim().max(160).regex(safeTextRegex).optional(),
  heroSubtitle: z.string().trim().max(500).regex(safeTextRegex).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  googleMapsUrl: z.string().trim().url().optional().or(z.literal("")),
  gstEnabled: z.boolean().optional(),
  gstin: z.string().trim().max(20).regex(/^[A-Z0-9]*$/i).optional().or(z.literal("")),
  googleReviewUrl: z.string().trim().url().optional().or(z.literal("")),
  deletePin: z.string().trim().min(3).max(12).regex(/^[0-9a-zA-Z]+$/).optional().or(z.literal("")),
  perKgCookingRatePaise: z.number().int().min(0).max(500000).optional(),
  upiId: z
    .string()
    .trim()
    .max(100)
    .regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/, "Enter a valid UPI ID (e.g. name@okicici)")
    .optional()
    .or(z.literal("")),
  upiPayeeName: z.string().trim().max(100).regex(safeTextRegex).optional().or(z.literal("")),
  checkInTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  checkOutTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  foodRulesEn: z.string().trim().min(5).max(1000).regex(safeTextRegex),
  foodRulesHi: z.string().trim().min(5).max(1000).regex(safeTextRegex),
  foodRulesMr: z.string().trim().min(5).max(1000).regex(safeTextRegex),
  bookingPolicy: z.string().trim().min(5).max(2000).regex(safeTextRegex).optional(),
  cancellationPolicy: z.string().trim().min(5).max(2000).regex(safeTextRegex).optional(),
  termsText: z.string().trim().min(5).max(2000).regex(safeTextRegex).optional(),
});

const imageUrlOrDataUri = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("https://") ||
      val.startsWith("http://") ||
      val.startsWith("data:image/"),
    "Must be an https:// image URL or uploaded image"
  );

export const roomPhotosSchema = z.object({
  hero: imageUrlOrDataUri.nullable().optional(),
  bathroom: imageUrlOrDataUri.nullable().optional(),
  balcony: imageUrlOrDataUri.nullable().optional(),
  gallery: z.array(imageUrlOrDataUri).default([]),
});

export const createRoomSchema = z.object({
  homestayId: z.string().uuid("Save homestay profile first"),
  itemCode: z.string().trim().max(32).regex(/^[A-Za-z0-9-_]*$/).optional(),
  name: z.string().trim().min(2).max(100).regex(safeTextRegex),
  roomNumber: z.string().trim().min(1).max(20).regex(/^[a-zA-Z0-9-]+$/),
  category: z.enum(["AC", "NON_AC"]),
  roomCategory: z.enum(["Standard", "Deluxe", "Family", "Cottage"]).default("Standard"),
  defaultAcMode: z.enum(["AC", "NON_AC"]).default("AC"),
  searchKeywords: z.string().trim().max(200).regex(safeTextRegex).optional(),
  bedType: z.enum(["KING", "QUEEN", "TWIN", "EXTRA_MATTRESS"]).default("QUEEN"),
  bathroomType: z
    .enum(["ATTACHED_WESTERN", "ATTACHED_INDIAN"])
    .default("ATTACHED_WESTERN"),
  hasBalcony: z.boolean().default(false),
  baseRatePaise: z.number().int().positive(),
  weekendRatePaise: z.number().int().positive().nullable().optional(),
  allowAcSwitch: z.boolean().default(true),
  nonAcRatePaise: z.number().int().positive().nullable().optional(),
  discountEnabled: z.boolean().default(false),
  discountPercent: z.number().int().min(0).max(80).default(0),
  extraAdultRatePaise: z.number().int().min(0).default(0),
  baseCapacity: z.number().int().min(1).max(10).default(2),
  maxCapacity: z.number().int().min(1).max(12).default(3),
  extraBedAllowed: z.boolean().default(true),
  extraBedRate: z.number().min(0).max(50000).default(500),
  showOnBookingPage: z.boolean().default(true),
  maxAdults: z.number().int().min(1).max(10),
  maxChildren: z.number().int().min(0).max(10),
  amenities: z.array(z.string().trim().min(1).max(40).regex(safeTextRegex)).default([]),
  description: z.string().trim().max(500).regex(safeTextRegex).optional(),
  imageUrl: imageUrlOrDataUri.nullable().optional(),
  photos: roomPhotosSchema.optional(),
});

export const updateRoomSchema = z.object({
  roomId: z.string().uuid(),
  isActive: z.boolean().optional(),
  itemCode: z.string().trim().max(32).regex(/^[A-Za-z0-9-_]*$/).nullable().optional(),
  name: z.string().trim().min(2).max(100).regex(safeTextRegex).optional(),
  roomNumber: z.string().trim().min(1).max(20).regex(/^[a-zA-Z0-9-]+$/).optional(),
  category: z.enum(["AC", "NON_AC"]).optional(),
  roomCategory: z.enum(["Standard", "Deluxe", "Family", "Cottage"]).optional(),
  defaultAcMode: z.enum(["AC", "NON_AC"]).optional(),
  searchKeywords: z.string().trim().max(200).regex(safeTextRegex).nullable().optional(),
  maxAdults: z.number().int().min(1).max(10).optional(),
  baseCapacity: z.number().int().min(1).max(10).optional(),
  maxCapacity: z.number().int().min(1).max(12).optional(),
  extraBedAllowed: z.boolean().optional(),
  extraBedRate: z.number().min(0).max(50000).optional(),
  showOnBookingPage: z.boolean().optional(),
  extraAdultRatePaise: z.number().int().min(0).optional(),
  bedType: z.enum(["KING", "QUEEN", "TWIN", "EXTRA_MATTRESS"]).optional(),
  description: z.string().trim().max(500).regex(safeTextRegex).nullable().optional(),
  baseRatePaise: z.number().int().positive().optional(),
  weekendRatePaise: z.number().int().positive().nullable().optional(),
  allowAcSwitch: z.boolean().optional(),
  nonAcRatePaise: z.number().int().positive().nullable().optional(),
  discountEnabled: z.boolean().optional(),
  discountPercent: z.number().int().min(0).max(80).optional(),
  amenities: z.array(z.string().trim().min(1).max(40).regex(safeTextRegex)).optional(),
  imageUrl: imageUrlOrDataUri.nullable().optional(),
});

export const createMenuItemSchema = z.object({
  homestayId: z.string().uuid("Save homestay profile first"),
  nameEn: z.string().trim().min(2).max(120).regex(safeTextRegex),
  nameHi: z.string().trim().min(2).max(120).regex(safeTextRegex),
  nameMr: z.string().trim().min(2).max(120).regex(safeTextRegex),
  descriptionEn: z.string().trim().max(300).regex(safeTextRegex).optional(),
  category: z.enum(["FISH", "CHICKEN", "VEG", "MALVANI_NASHTA"]),
  pricePaise: z.number().int().min(0),
  itemType: z.enum(["IN_HOUSE", "RETAIL", "OUTSOURCED"]).default("IN_HOUSE"),
  cuisineType: z
    .enum(["MALVANI_AUTHENTIC", "INDIAN", "CHINESE", "BEVERAGE", "OTHER"])
    .nullable()
    .optional(),
  mealSlot: z
    .enum(["NASHTA", "LUNCH", "DINNER", "SNACKS", "ALL_DAY"])
    .nullable()
    .optional(),
  unit: z
    .enum(["PLATE", "BOTTLE", "CAN", "PIECE", "PACK", "KG", "LITER", "GLASS", "THALI", "CUP", "NIGHT"])
    .default("PLATE"),
  piecesOrPortion: z.string().trim().max(80).regex(safeTextRegex).optional(),
  purchasePricePaise: z.number().int().min(0).default(0),
  currentStock: z.number().int().min(0).default(0),
  lowStockLimit: z.number().int().min(0).default(5),
  supplierName: z.string().trim().max(120).regex(safeTextRegex).optional(),
  barcode: z.string().trim().max(64).regex(safeTextRegex).optional(),
  itemCode: z.string().trim().max(32).regex(/^[A-Za-z0-9-_]*$/).optional(),
  isPriceEditable: z.boolean().default(true),
  manualPriceOnBill: z.boolean().default(false),
  searchKeywords: z.string().trim().max(200).regex(safeTextRegex).optional(),
  subCategory: z.string().trim().max(60).regex(safeTextRegex).optional(),
  prepTimeMins: z.number().int().min(0).max(1440).default(0),
  imageUrl: imageUrlOrDataUri.nullable().optional(),
  showOnBookingSite: z.boolean().default(true),
  showOnBookingPage: z.boolean().optional(),
});

export const createWholesalerSchema = z.object({
  homestayId: z.string().uuid(),
  name: z.string().trim().min(2).max(120).regex(safeTextRegex),
  phone: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(200).regex(safeTextRegex).optional(),
});

export const toggleMenuItemSchema = z.object({
  menuItemId: z.string().uuid(),
  isAvailable: z.boolean().optional(),
  showOnBookingSite: z.boolean().optional(),
  showOnBookingPage: z.boolean().optional(),
  imageUrl: imageUrlOrDataUri.nullable().optional(),
  itemCode: z.string().trim().max(32).regex(/^[A-Za-z0-9-_]*$/).nullable().optional(),
  nameEn: z.string().trim().min(2).max(120).regex(safeTextRegex).optional(),
  category: z.enum(["FISH", "CHICKEN", "VEG", "MALVANI_NASHTA"]).optional(),
  itemType: z.enum(["IN_HOUSE", "RETAIL", "OUTSOURCED"]).optional(),
  cuisineType: z
    .enum(["MALVANI_AUTHENTIC", "INDIAN", "CHINESE", "BEVERAGE", "OTHER"])
    .nullable()
    .optional(),
  subCategory: z.string().trim().max(60).regex(safeTextRegex).nullable().optional(),
  unit: z
    .enum(["PLATE", "BOTTLE", "CAN", "PIECE", "PACK", "KG", "LITER", "GLASS", "THALI", "CUP", "NIGHT"])
    .optional(),
  piecesOrPortion: z.string().trim().max(80).regex(safeTextRegex).nullable().optional(),
  pricePaise: z.number().int().min(0).optional(),
  manualPriceOnBill: z.boolean().optional(),
  isPriceEditable: z.boolean().optional(),
  purchasePricePaise: z.number().int().min(0).optional(),
  currentStock: z.number().int().min(0).optional(),
  lowStockLimit: z.number().int().min(0).optional(),
  supplierName: z.string().trim().max(120).regex(safeTextRegex).nullable().optional(),
  barcode: z.string().trim().max(64).regex(safeTextRegex).nullable().optional(),
  searchKeywords: z.string().trim().max(200).regex(safeTextRegex).nullable().optional(),
});

export const deleteLockSchema = z.object({
  id: z.string().uuid(),
  confirmPhrase: z.string().trim().min(1).max(120),
  reason: z.string().trim().min(5).max(300).regex(safeTextRegex),
  mode: z.enum(["HARD_DELETE", "ARCHIVE"]).optional(),
});

export const icalSyncSchema = z.object({
  homestayId: z.string().uuid(),
  roomId: z.string().uuid(),
  source: z.enum(["AIRBNB", "BOOKING_COM", "ICAL"]).default("ICAL"),
  icalUrl: z.string().trim().url(),
});

export const customAmenitySchema = z.object({
  homestayId: z.string().uuid(),
  label: z.string().trim().min(2).max(40).regex(safeTextRegex),
});

export const wasteLogSchema = z.object({
  homestayId: z.string().uuid(),
  menuItemId: z.string().uuid(),
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  orderedQty: z.number().int().min(0).default(0),
  billedQty: z.number().int().min(0).default(0),
  wastedQty: z.number().int().min(0),
  homeUseQty: z.number().int().min(0),
  notes: z.string().trim().max(200).regex(safeTextRegex).optional(),
});

export const posAddItemSchema = z.object({
  bookingId: z.string().uuid(),
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20).default(1),
  mealSlot: z.enum(["BREAKFAST", "LUNCH", "DINNER"]).default("LUNCH"),
  unitPriceOverridePaise: z.number().int().min(0).optional(),
  overrideNote: z.string().trim().max(150).regex(safeTextRegex).optional(),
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
