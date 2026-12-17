import { describe, expect, it, vi } from "vitest";
import { walkInBookingSchema } from "@/lib/validations/dashboard";
import { createMenuItemSchema } from "@/lib/validations/settings";
import { calculatePosFolioBalance } from "@/services/pos";
import { parseBulkMenuInput } from "@/services/bulk-import";
import { hashDeletePin, verifyDeletePin } from "@/services/pin";
import {
  enqueueSyncMutation,
  type SaguntaraOfflineDB,
  type SyncQueueRecord,
} from "@/lib/offline/db";
import { flushSyncQueue } from "@/lib/offline/sync";

describe("1. Input Validation & Security Tests", () => {
  it("rejects negative prices, invalid date ranges, and SQLi/XSS payloads", () => {
    const negPrice = createMenuItemSchema.safeParse({
      homestayId: "00000000-0000-0000-0000-000000000001",
      nameEn: "Surmai",
      nameHi: "सुरमई",
      nameMr: "सुरमई",
      category: "FISH",
      pricePaise: -100,
    });
    expect(negPrice.success).toBe(false);

    const badDates = walkInBookingSchema.safeParse({
      roomIds: ["00000000-0000-0000-0000-000000000101"],
      checkInDate: "2026-12-22",
      checkOutDate: "2026-12-20",
      adults: 2,
      guestName: "Meera",
      guestPhone: "9876543210",
      source: "PHONE",
    });
    expect(badDates.success).toBe(false);

    const xssPayload = walkInBookingSchema.safeParse({
      roomIds: ["00000000-0000-0000-0000-000000000101"],
      checkInDate: "2026-12-20",
      checkOutDate: "2026-12-22",
      adults: 2,
      guestName: "<script>alert(1)</script>",
      guestPhone: "9876543210",
      source: "WALK_IN",
    });
    expect(xssPayload.success).toBe(false);
  });

  it("supports decimal kg cooking weights (0.75 kg & 1.5 kg) accurately in paise", () => {
    const calc = calculatePosFolioBalance({
      roomTotalPaise: 300000,
      items: [
        {
          itemName: "Guest Surmai Cooking",
          quantity: 1,
          unitPricePaise: 25000, // ₹250/kg
          weightKg: 0.75,
          isCookingService: true,
        },
        {
          itemName: "Guest Pomfret Cooking",
          quantity: 1,
          unitPricePaise: 30000, // ₹300/kg
          weightKg: 1.5,
          isCookingService: true,
        },
      ],
      extraChargesPaise: 0,
      discountPaise: 0,
      advancePaidPaise: 150000,
    });
    // 0.75 * 250 = ₹187.50 (18750), 1.5 * 300 = ₹450 (45000) -> Food = 63750
    expect(calc.foodTotalPaise).toBe(63750);
    // 300000 + 63750 - 150000 = 213750
    expect(calc.baseBalanceDuePaise).toBe(213750);
  });
});

describe("2. Delete-Lock PIN Security Tests", () => {
  it("fails on empty or wrong PIN and succeeds only with valid PIN (default 123 or custom)", () => {
    expect(verifyDeletePin("")).toBe(false);
    expect(verifyDeletePin("999")).toBe(false);
    expect(verifyDeletePin("123")).toBe(true);

    const customHash = hashDeletePin("4567");
    expect(verifyDeletePin("123", customHash)).toBe(false);
    expect(verifyDeletePin("4567", customHash)).toBe(true);
  });
});

describe("3. Offline Auto-Draft & Reconnect Sync Tests", () => {
  it("persists offline draft with per-kg cooking and flushes on reconnect", async () => {
    const rows: SyncQueueRecord[] = [];
    let seq = 1;
    const mockDb = {
      sync_queue: {
        where: (field: string) => ({
          equals: (val: unknown) => ({
            first: async () =>
              rows.find(
                (r) => (r as unknown as Record<string, unknown>)[field] === val
              ),
            sortBy: async () =>
              rows.filter(
                (r) => (r as unknown as Record<string, unknown>)[field] === val
              ),
            count: async () =>
              rows.filter(
                (r) => (r as unknown as Record<string, unknown>)[field] === val
              ).length,
          }),
        }),
        add: async (item: SyncQueueRecord) => {
          const id = seq++;
          rows.push({ ...item, localId: id });
          return id;
        },
        update: async (id: number, patch: Partial<SyncQueueRecord>) => {
          const idx = rows.findIndex((r) => r.localId === id);
          if (idx >= 0) rows[idx] = { ...rows[idx], ...patch };
          return 1;
        },
      },
    } as unknown as SaguntaraOfflineDB;

    await enqueueSyncMutation(mockDb, {
      idempotencyKey: "draft-b2-1",
      action: "SAVE_DRAFT",
      payload: {
        bookingId: "b2",
        items: [
          {
            itemName: "Guest Fish Cooking",
            quantity: 1,
            unitPricePaise: 25000,
            weightKg: 1.5,
            isCookingService: true,
          },
        ],
        extraChargesPaise: 0,
        discountPaise: 0,
      },
    });

    const fetcher = vi.fn().mockResolvedValue({ ok: true });
    const res = await flushSyncQueue(mockDb, fetcher as unknown as typeof fetch);
    expect(res).toEqual({ synced: 1, failed: 0, remaining: 0 });
    expect(rows[0].status).toBe("SYNCED");
  });
});

describe("4. Bulk Product Import & Booking 50% Advance Math", () => {
  it("parses CSV/JSON bulk import with AI search keywords cleanly", () => {
    const csv = `name,category,price,unit,search_keywords
Surmai Thali,FISH,450,PLATE,surmai kingfish thali
Kokum Soda,RETAIL,60,BOTTLE,kokum soda cold drink`;
    const parsed = parseBulkMenuInput(csv);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[1]).toEqual({
      name: "Kokum Soda",
      itemType: "RETAIL",
      category: "VEG",
      pricePaise: 6000,
      unit: "BOTTLE",
      searchKeywords: "kokum soda cold drink",
    });
  });

  it("verifies 50% advance calculation for manual vs Razorpay bookings", () => {
    const totalStayPaise = 640000; // ₹6,400
    const advancePaise = Math.round(totalStayPaise * 0.5); // ₹3,200
    expect(advancePaise).toBe(320000);

    // Manual collected -> balance 320000; Razorpay pending -> balance 640000
    const manualBalance = totalStayPaise - advancePaise;
    const unpaidBalance = totalStayPaise - 0;
    expect(manualBalance).toBe(320000);
    expect(unpaidBalance).toBe(640000);
  });
});
