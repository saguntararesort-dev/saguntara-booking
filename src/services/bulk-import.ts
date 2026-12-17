import { z } from "zod";

export interface ParsedBulkProduct {
  name: string;
  itemType: "IN_HOUSE" | "RETAIL";
  category: "FISH" | "CHICKEN" | "VEG" | "MALVANI_NASHTA";
  pricePaise: number;
  unit: "PLATE" | "BOTTLE" | "CAN" | "PIECE" | "PACK" | "KG" | "LITER";
  searchKeywords: string;
}

const rawBulkRowSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1),
  price: z.coerce.number().min(0).max(100000),
  unit: z.string().trim().default("PLATE"),
  search_keywords: z.string().trim().max(200).optional().default(""),
});

function mapCategoryAndType(rawCategory: string): {
  itemType: "IN_HOUSE" | "RETAIL";
  category: "FISH" | "CHICKEN" | "VEG" | "MALVANI_NASHTA";
} {
  const c = rawCategory.trim().toUpperCase();
  if (c === "RETAIL" || c.includes("RETAIL") || c.includes("DRINK")) {
    return { itemType: "RETAIL", category: "VEG" };
  }
  if (c === "FISH") return { itemType: "IN_HOUSE", category: "FISH" };
  if (c === "CHICKEN") return { itemType: "IN_HOUSE", category: "CHICKEN" };
  if (c.includes("NASHTA")) {
    return { itemType: "IN_HOUSE", category: "MALVANI_NASHTA" };
  }
  return { itemType: "IN_HOUSE", category: "VEG" };
}

function mapUnit(
  rawUnit: string
): "PLATE" | "BOTTLE" | "CAN" | "PIECE" | "PACK" | "KG" | "LITER" {
  const u = rawUnit.trim().toUpperCase();
  if (
    u === "PLATE" ||
    u === "BOTTLE" ||
    u === "CAN" ||
    u === "PIECE" ||
    u === "PACK" ||
    u === "KG" ||
    u === "LITER"
  ) {
    return u;
  }
  return "PLATE";
}

export function parseBulkMenuInput(rawText: string): {
  items: ParsedBulkProduct[];
  errors: string[];
} {
  const trimmed = rawText.trim();
  if (!trimmed) return { items: [], errors: ["Input is empty"] };

  const rawRows: Record<string, unknown>[] = [];
  const errors: string[] = [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (!Array.isArray(parsed)) {
        return { items: [], errors: ["JSON must be an array of products"] };
      }
      for (const entry of parsed) {
        if (entry && typeof entry === "object") {
          rawRows.push(entry as Record<string, unknown>);
        }
      }
    } catch {
      return { items: [], errors: ["Invalid JSON syntax"] };
    }
  } else {
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return {
        items: [],
        errors: ["CSV must include a header row and at least 1 product row"],
      };
    }
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? "";
      });
      rawRows.push(obj);
    }
  }

  const items: ParsedBulkProduct[] = [];
  rawRows.forEach((row, idx) => {
    const res = rawBulkRowSchema.safeParse(row);
    if (!res.success) {
      errors.push(`Row ${idx + 1}: invalid name/price/category`);
      return;
    }
    const mapped = mapCategoryAndType(res.data.category);
    items.push({
      name: res.data.name,
      itemType: mapped.itemType,
      category: mapped.category,
      pricePaise: Math.round(res.data.price * 100),
      unit: mapUnit(res.data.unit),
      searchKeywords: res.data.search_keywords,
    });
  });

  return { items, errors };
}
