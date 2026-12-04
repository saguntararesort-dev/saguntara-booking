import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createOrder } from "@/app/api/bookings/create-order/route";

interface StoredBooking {
  id: string;
  booking_code: string;
  room_id: string;
  check_in_date: string;
  check_out_date: string;
  status: string;
  lock_expires_at: string | null;
  idempotency_key: string;
  razorpay_order_id: string;
  advance_amount_paise: number;
  room_total_paise: number;
}

const storedBookings: StoredBooking[] = [];
let orderCounter = 0;

vi.mock("@/services/razorpay", () => ({
  createRazorpayAdvanceOrder: vi.fn(async ({ amountPaise }) => {
    orderCounter += 1;
    return {
      id: `order_mock_${orderCounter}`,
      amount: amountPaise,
      currency: "INR",
    };
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: async () => ({ data: { user: null } }),
    },
  })),
  createServiceClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "rooms") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "00000000-0000-0000-0000-000000000101",
                    homestay_id: "00000000-0000-0000-0000-000000000001",
                    name: "Konkan Breeze AC Suite",
                    base_rate_paise: 300000,
                    extra_adult_rate_paise: 50000,
                    max_adults: 3,
                    max_children: 2,
                    is_active: true,
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }

      if (table === "seasonal_pricing") {
        return {
          select: () => ({
            eq: () => ({
              lte: () => ({
                gte: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        };
      }

      if (table === "bookings") {
        return {
          select: (cols: string) => {
            if (cols.includes("idempotency_key") || cols.includes("razorpay_order_id")) {
              return {
                eq: (_col: string, val: string) => ({
                  maybeSingle: async () => ({
                    data:
                      storedBookings.find((b) => b.idempotency_key === val) ??
                      null,
                    error: null,
                  }),
                }),
              };
            }
            // Availability query
            return {
              eq: (_col: string, roomId: string) => ({
                lt: (_c2: string, checkOut: string) => ({
                  gt: (_c3: string, checkIn: string) => ({
                    in: async (_c4: string, statuses: string[]) => ({
                      data: storedBookings.filter(
                        (b) =>
                          b.room_id === roomId &&
                          b.check_in_date < checkOut &&
                          b.check_out_date > checkIn &&
                          statuses.includes(b.status)
                      ),
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          },
          insert: (payload: Omit<StoredBooking, "id">) => ({
            select: () => ({
              single: async () => {
                // Simulate atomic DB check on insert
                const conflict = storedBookings.some(
                  (b) =>
                    b.room_id === payload.room_id &&
                    b.check_in_date < payload.check_out_date &&
                    b.check_out_date > payload.check_in_date &&
                    b.status === "PENDING_PAYMENT" &&
                    b.lock_expires_at &&
                    b.lock_expires_at > new Date().toISOString()
                );
                if (conflict) {
                  return { data: null, error: { code: "23P01", message: "conflict" } };
                }
                const row: StoredBooking = {
                  ...payload,
                  id: `bk_${storedBookings.length + 1}`,
                };
                storedBookings.push(row);
                return { data: row, error: null };
              },
            }),
          }),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  })),
}));

describe("Concurrent booking race condition", () => {
  beforeEach(() => {
    storedBookings.length = 0;
    orderCounter = 0;
  });

  it("allows only one reservation and blocks the overlapping concurrent request", async () => {
    const makeRequest = (guestName: string, idempotencyKey: string) =>
      createOrder(
        new Request("http://localhost:3000/api/bookings/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomId: "00000000-0000-0000-0000-000000000101",
            checkInDate: "2026-12-20",
            checkOutDate: "2026-12-22",
            adults: 2,
            children: 0,
            guestName,
            guestPhone: "9876543210",
            preferredLanguage: "en",
            policyAccepted: true,
            idempotencyKey,
          }),
        })
      );

    const [res1, res2] = await Promise.all([
      makeRequest("Guest One", "idem_concurrent_1"),
      makeRequest("Guest Two", "idem_concurrent_2"),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses[0]).toBe(201);
    expect([409, 500]).toContain(statuses[1]);
    expect(storedBookings).toHaveLength(1);
  });
});
