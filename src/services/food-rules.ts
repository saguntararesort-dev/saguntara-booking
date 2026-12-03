export const STANDARD_MENU_MIN_HOURS = 15;
export const CUSTOM_REQUEST_MIN_HOURS = 24;

export interface FoodLeadTimeInput {
  scheduledFor: Date;
  now?: Date;
  isCustomRequest: boolean;
}

export interface FoodLeadTimeResult {
  allowed: boolean;
  requiredHours: number;
  actualHours: number;
  reason?: string;
}

/**
 * Enforces Malvani kitchen preparation lead times:
 * - Standard Malvani menu items: minimum 15 hours before scheduled meal time
 * - Custom dish requests: minimum 24 hours before scheduled meal time
 */
export function validateFoodOrderLeadTime(
  input: FoodLeadTimeInput
): FoodLeadTimeResult {
  const now = input.now ?? new Date();
  const requiredHours = input.isCustomRequest
    ? CUSTOM_REQUEST_MIN_HOURS
    : STANDARD_MENU_MIN_HOURS;

  const diffMs = input.scheduledFor.getTime() - now.getTime();
  const actualHours = diffMs / (1000 * 60 * 60);

  if (Number.isNaN(actualHours) || actualHours < requiredHours) {
    return {
      allowed: false,
      requiredHours,
      actualHours: Number.isNaN(actualHours) ? 0 : Math.max(0, actualHours),
      reason: input.isCustomRequest
        ? `Custom Malvani meal requests must be placed at least ${CUSTOM_REQUEST_MIN_HOURS} hours in advance.`
        : `Standard Malvani menu orders must be placed at least ${STANDARD_MENU_MIN_HOURS} hours in advance.`,
    };
  }

  return {
    allowed: true,
    requiredHours,
    actualHours,
  };
}
