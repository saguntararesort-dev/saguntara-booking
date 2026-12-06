import { describe, expect, it, vi } from "vitest";
import {
  calculatePosFolioBalance,
  rankTop24MenuItems,
  serializeCleanInvoice,
} from "@/services/pos";
import {
  enqueueSyncMutation,
  type SaguntaraOfflineDB,
  type SyncQueueRecord,
} from "@/lib/offline/db";
import { flushSyncQueue } from "@/lib/offline/sync";

function createMockSyncDb() {
  const rows: SyncQueueRecord[] = [];
  let seq = 1;

  const table = {
    where: (field: string) => ({
      equals: (value: unknown) => ({
        first: async () =>
          rows.find((r) => (r as unknown as Record<string, unknown>)[field] === value),
        sortBy: async () =>
          rows
            .filter((r) => (r as unknown as Record<string, unknown>)[field] === value)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        count: async () =>
          rows.filter((r) => (r as unknown as Record<string, unknown>)[field] === value)
            .length,
      }),
    }),
    add: async (item: SyncQueueRecord) => {
      const id = seq++;
      rows.push({ ...item, localId: id });
      return id;
    },
    update: async (localId: number, patch: Partial<SyncQueueRecord>) => {
      const idx = rows.findIndex((r) => r.localId === localId);
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], ...patch };
      }
      return 1;
    },
  };

  return {
    db: { sync_queue: table } as unknown as SaguntaraOfflineDB,
    rows,
  };
}

describe("POS Folio Balance & Razorpay 2.36% Gross-Up", () => {
  it("computes exact Base Balance Due and 2.36% gross-up in paise", () => {
    const calc = calculatePosFolioBalance({
      roomTotalPaise: 640000, // ₹6,400
      items: [
        { itemName: "Surmai Thali", quantity: 2, unitPricePaise: 45000 }, // ₹900
        { itemName: "Kokum Sarbat", quantity: 3, unitPricePaise: 6000 }, // ₹180
      ],
      extraChargesPaise: 50000, // ₹500
      discountPaise: 20000, // ₹200
      advancePaidPaise: 320000, // ₹3,200
    });

    // 6400 + 900 + 180 + 500 - 200 - 3200 = ₹4,580 = 458000 paise
    expect(calc.foodTotalPaise).toBe(108000);
    expect(calc.baseBalanceDuePaise).toBe(458000);

    // ceil(4580 / 0.9764) = ceil(4690.699...) = ₹4,691 = 469100 paise
    expect(calc.onlineGrossUp.baseAmountPaise).toBe(458000);
    expect(calc.onlineGrossUp.grossAmountPaise).toBe(469100);
    expect(calc.onlineGrossUp.convenienceFeePaise).toBe(11100);
  });

  it("ranks Top-24 fast-tap items by sales count descending", () => {
    const items = Array.from({ length: 30 }, (_, i) => ({
      id: `item-${i + 1}`,
      is_available: true,
      sales_count: i + 1,
    }));
    const top24 = rankTop24MenuItems(items);
    expect(top24).toHaveLength(24);
    expect(top24[0].id).toBe("item-30");
    expect(top24[23].id).toBe("item-7");
  });
});

describe("Offline Sync Queue Idempotency & Flushing", () => {
  it("deduplicates repeated mutations with the same idempotencyKey and flushes FIFO", async () => {
    const { db, rows } = createMockSyncDb();

    const first = await enqueueSyncMutation(db, {
      idempotencyKey: "draft-b1-1",
      action: "SAVE_DRAFT",
      payload: { bookingId: "b1", items: [], extraChargesPaise: 0, discountPaise: 0 },
    });
    expect(first).toEqual({ queued: true, deduplicated: false });

    const duplicate = await enqueueSyncMutation(db, {
      idempotencyKey: "draft-b1-1",
      action: "SAVE_DRAFT",
      payload: {
        bookingId: "b1",
        items: [{ itemName: "Poha", quantity: 1, unitPricePaise: 8000 }],
        extraChargesPaise: 0,
        discountPaise: 0,
      },
    });
    expect(duplicate).toEqual({ queued: true, deduplicated: true });
    expect(rows).toHaveLength(1);

    const fetcher = vi.fn().mockResolvedValue({ ok: true });
    const result = await flushSyncQueue(db, fetcher as unknown as typeof fetch);

    expect(result).toEqual({ synced: 1, failed: 0, remaining: 0 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(rows[0].status).toBe("SYNCED");

    // Re-queueing an already SYNCED key is ignored
    const afterSync = await enqueueSyncMutation(db, {
      idempotencyKey: "draft-b1-1",
      action: "SAVE_DRAFT",
      payload: { bookingId: "b1", items: [], extraChargesPaise: 0, discountPaise: 0 },
    });
    expect(afterSync).toEqual({ queued: false, deduplicated: true });
  });
});

describe("Clean Customer Invoice Serializer", () => {
  it("strips purchase_price_paise, current_stock, and supplier_name from invoice output", () => {
    const invoice = serializeCleanInvoice({
      bookingCode: "SAG-2026-001",
      guestName: "Aarav Kulkarni",
      roomLabel: "Room 101 (Konkan Breeze)",
      checkInDate: "2026-12-10",
      checkOutDate: "2026-12-12",
      billStatus: "FINALIZED",
      roomTotalPaise: 640000,
      extraChargesPaise: 0,
      discountPaise: 0,
      advancePaidPaise: 320000,
      items: [
        {
          menuItemId: "m1",
          itemName: "Bisleri 1L",
          quantity: 2,
          unitPricePaise: 2000,
          purchase_price_paise: 1200,
          current_stock: 48,
          supplier_name: "Konkan Distributors",
        },
      ],
    });

    const json = JSON.stringify(invoice);
    expect(json).not.toContain("purchase_price_paise");
    expect(json).not.toContain("current_stock");
    expect(json).not.toContain("supplier_name");
    expect(json).not.toContain("Konkan Distributors");
    expect(invoice.items[0]).toEqual({
      name: "Bisleri 1L",
      quantity: 2,
      unitPricePaise: 2000,
      lineTotalPaise: 4000,
    });
    expect(invoice.baseBalanceDuePaise).toBe(324000);
  });
});
