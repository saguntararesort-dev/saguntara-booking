import type { SaguntaraOfflineDB, SyncQueueRecord } from "./db";

export interface SyncFlushResult {
  synced: number;
  failed: number;
  remaining: number;
}

export async function flushSyncQueue(
  db: SaguntaraOfflineDB,
  fetcher: typeof fetch = fetch
): Promise<SyncFlushResult> {
  const pending = await db.sync_queue
    .where("status")
    .equals("PENDING")
    .sortBy("createdAt");

  let synced = 0;
  let failed = 0;

  for (const item of pending) {
    try {
      const ok = await dispatchMutation(item, fetcher);
      if (ok) {
        await db.sync_queue.update(item.localId!, {
          status: "SYNCED",
          errorMessage: undefined,
        });
        synced += 1;
      } else {
        await db.sync_queue.update(item.localId!, {
          status: "FAILED",
          errorMessage: "Server rejected sync payload",
        });
        failed += 1;
      }
    } catch (err) {
      await db.sync_queue.update(item.localId!, {
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message : "Network error",
      });
      failed += 1;
    }
  }

  const remaining = await db.sync_queue
    .where("status")
    .equals("PENDING")
    .count();

  return { synced, failed, remaining };
}

async function dispatchMutation(
  item: SyncQueueRecord,
  fetcher: typeof fetch
): Promise<boolean> {
  if (item.action === "SAVE_DRAFT") {
    const bookingId = String(item.payload.bookingId ?? "");
    const res = await fetcher(`/api/dashboard/bookings/${bookingId}/bill`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...item.payload,
        idempotencyKey: item.idempotencyKey,
      }),
    });
    return res.ok;
  }

  if (item.action === "FINALIZE_CASH_BILL") {
    const bookingId = String(item.payload.bookingId ?? "");
    const res = await fetcher(`/api/dashboard/bookings/${bookingId}/bill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...item.payload,
        action: "FINALIZE_CASH",
        idempotencyKey: item.idempotencyKey,
      }),
    });
    return res.ok;
  }

  if (item.action === "CREATE_WALKIN") {
    const res = await fetcher("/api/dashboard/walk-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item.payload),
    });
    return res.ok;
  }

  return false;
}
