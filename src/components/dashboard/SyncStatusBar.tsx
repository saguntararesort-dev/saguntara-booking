"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getOfflineDb } from "@/lib/offline/db";
import { flushSyncQueue } from "@/lib/offline/sync";

export default function SyncStatusBar({ iconOnly = false }: { iconOnly?: boolean }) {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const refreshPendingCount = useCallback(async () => {
    try {
      const db = getOfflineDb();
      const count = await db.sync_queue.where("status").equals("PENDING").count();
      setPendingCount(count);
    } catch {
      // Ignore IndexedDB unavailability in SSR/restricted contexts
    }
  }, []);

  const syncCloud = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setOnline(false);
      return;
    }
    setSyncing(true);
    try {
      const db = getOfflineDb();
      await flushSyncQueue(db);

      const res = await fetch("/api/dashboard/offline-snapshot");
      if (res.ok) {
        const snapshot = await res.json();
        if (Array.isArray(snapshot.bookings)) {
          await db.bookings.bulkPut(snapshot.bookings);
        }
        if (Array.isArray(snapshot.foodMenu)) {
          await db.food_menu.bulkPut(snapshot.foodMenu);
        }
        setLastSyncedAt(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      }
      await refreshPendingCount();
      router.refresh();
    } finally {
      setSyncing(false);
    }
  }, [refreshPendingCount, router]);

  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void refreshPendingCount();

    const handleOnline = () => {
      setOnline(true);
      void syncCloud();
    };
    const handleOffline = () => {
      setOnline(false);
    };
    const handleQueueUpdated = () => {
      void refreshPendingCount();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("saguntara-sync-updated", handleQueueUpdated);

    // Initial background snapshot when online + register PWA Service Worker
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (typeof navigator === "undefined" || navigator.onLine) {
      void syncCloud();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("saguntara-sync-updated", handleQueueUpdated);
    };
  }, [refreshPendingCount, syncCloud]);

  // Auto-sync new online bookings into IndexedDB via Supabase Realtime
  useEffect(() => {
    if (!online) return;
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    const supabase = createClient();
    const channel = supabase
      .channel("offline-bookings-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => {
          void syncCloud();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [online, syncCloud]);

  if (iconOnly) {
    const tooltip = online
      ? `Online${pendingCount > 0 ? ` · ${pendingCount} queued` : ""}${
          lastSyncedAt ? ` · Synced ${lastSyncedAt}` : " · Click to Sync Cloud"
        }`
      : `Offline Mode${pendingCount > 0 ? ` (${pendingCount} queued)` : ""}`;
    return (
      <button
        type="button"
        onClick={() => void syncCloud()}
        disabled={!online || syncing}
        title={tooltip}
        aria-label="Online status and Cloud Sync"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
      >
        <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
        <span
          className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-stone-800 ${
            online ? "bg-emerald-500" : "bg-red-500"
          }`}
        />
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
          online
            ? "bg-emerald-100 text-emerald-800"
            : "bg-red-100 text-red-800"
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            online ? "bg-emerald-500" : "bg-red-500"
          }`}
        />
        {online ? "Online" : "Offline Mode"}
        {pendingCount > 0 ? ` (${pendingCount} queued)` : ""}
      </span>

      <button
        type="button"
        onClick={() => void syncCloud()}
        disabled={!online || syncing}
        title={
          online
            ? lastSyncedAt
              ? `Last synced at ${lastSyncedAt}`
              : "Sync offline queue and pull latest bookings & menu"
            : "Requires internet connection"
        }
        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {syncing ? "Syncing..." : "Sync Cloud"}
      </button>
    </div>
  );
}
