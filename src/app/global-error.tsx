"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("GlobalError caught:", error);
  }, [error]);

  async function handleClearCacheAndReload() {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  }

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#FAFAF9] p-6 font-sans text-[#1C1917]">
        <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-lg">
          <h2 className="text-lg font-bold text-stone-900">
            App Update / Session Refresh Needed
          </h2>
          <p className="mt-2 text-xs text-stone-600">
            {error?.message ||
              "A cached script failed to load after an update. Click below to refresh cleanly."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => void handleClearCacheAndReload()}
              className="rounded-lg bg-[#92400E] px-4 py-2 text-xs font-bold text-white hover:bg-[#78350F]"
            >
              Clear Cache &amp; Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
