import { describe, expect, it } from "vitest";
import {
  CUSTOM_REQUEST_MIN_HOURS,
  STANDARD_MENU_MIN_HOURS,
  validateFoodOrderLeadTime,
} from "@/services/food-rules";

describe("validateFoodOrderLeadTime", () => {
  const now = new Date("2026-12-10T06:00:00.000Z");

  it("rejects standard Malvani menu orders less than 15 hours ahead", () => {
    const scheduledFor = new Date(
      now.getTime() + (STANDARD_MENU_MIN_HOURS - 0.5) * 3600 * 1000
    );
    const result = validateFoodOrderLeadTime({
      scheduledFor,
      now,
      isCustomRequest: false,
    });

    expect(result.allowed).toBe(false);
    expect(result.requiredHours).toBe(15);
  });

  it("allows standard Malvani menu orders at or beyond 15 hours", () => {
    const scheduledFor = new Date(
      now.getTime() + STANDARD_MENU_MIN_HOURS * 3600 * 1000
    );
    const result = validateFoodOrderLeadTime({
      scheduledFor,
      now,
      isCustomRequest: false,
    });

    expect(result.allowed).toBe(true);
    expect(result.requiredHours).toBe(15);
  });

  it("rejects custom requests less than 24 hours ahead", () => {
    const scheduledFor = new Date(
      now.getTime() + (CUSTOM_REQUEST_MIN_HOURS - 1) * 3600 * 1000
    );
    const result = validateFoodOrderLeadTime({
      scheduledFor,
      now,
      isCustomRequest: true,
    });

    expect(result.allowed).toBe(false);
    expect(result.requiredHours).toBe(24);
  });

  it("allows custom requests at or beyond 24 hours", () => {
    const scheduledFor = new Date(
      now.getTime() + CUSTOM_REQUEST_MIN_HOURS * 3600 * 1000
    );
    const result = validateFoodOrderLeadTime({
      scheduledFor,
      now,
      isCustomRequest: true,
    });

    expect(result.allowed).toBe(true);
    expect(result.requiredHours).toBe(24);
  });
});
