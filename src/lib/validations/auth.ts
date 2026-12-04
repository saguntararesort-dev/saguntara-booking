import { z } from "zod";

const safeTextRegex = /^[^<>`$;\\]*$/;

export const staffSignupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name is required")
    .max(100)
    .regex(safeTextRegex, "Disallowed characters in full name"),
  email: z.string().trim().email("Valid email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72),
  role: z.enum(["owner", "manager"]).default("owner"),
  inviteCode: z.string().trim().max(128).optional().default(""),
});

export const createStaffMemberSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(safeTextRegex, "Disallowed characters in full name"),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8).max(72),
  role: z.enum(["manager", "owner"]).default("manager"),
});
