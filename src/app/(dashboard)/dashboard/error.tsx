"use client";

import Link from "next/link";

export default function DashboardErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
      <h2 className="text-lg font-bold text-stone-900">
        Something went wrong on this desk
      </h2>
      <p className="mt-2 text-xs text-stone-600">
        {error.message || "An unexpected error occurred. Your offline drafts remain safely saved in IndexedDB."}
      </p>
      <div className="mt-4 flex justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900"
        >
          Try Again
        </button>
        <Link
          href="/dashboard"
          className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700"
        >
          Back to Operations
        </Link>
      </div>
    </div>
  );
}
