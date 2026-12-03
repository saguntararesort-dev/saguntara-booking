import { z } from "zod";

const safeTextRegex = /^[^<>`$;\\]*$/;

export const createFoodOrderSchema = z
  .object({
    bookingId: z.string().uuid("Invalid booking ID"),
    menuItemId: z.string().uuid("Invalid menu item ID").optional(),
    quantity: z.number().int().min(1).max(20),
    mealSlot: z.enum(["BREAKFAST", "LUNCH", "DINNER"]),
    scheduledFor: z.string().datetime({ message: "Invalid ISO timestamp" }),
    isCustomRequest: z.boolean().default(false),
    customItemName: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(safeTextRegex, "Custom item name contains disallowed characters")
      .optional(),
    customNotes: z
      .string()
      .trim()
      .max(300)
      .regex(safeTextRegex, "Notes contain disallowed characters")
      .optional(),
  })
  .refine(
    (data) => (data.isCustomRequest ? Boolean(data.customItemName) : Boolean(data.menuItemId)),
    {
      message:
        "Standard orders require menuItemId; custom requests require customItemName",
      path: ["menuItemId"],
    }
  );

export type CreateFoodOrderInput = z.infer<typeof createFoodOrderSchema>;
