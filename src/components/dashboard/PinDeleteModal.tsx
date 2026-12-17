"use client";

import { useState } from "react";

interface PinDeleteModalProps {
  open: boolean;
  title: string;
  targetLabel: string;
  onClose: () => void;
  onConfirm: (params: {
    pin: string;
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export default function PinDeleteModal({
  open,
  title,
  targetLabel,
  onClose,
  onConfirm,
}: PinDeleteModalProps) {
  const [pin, setPin] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim() || reason.trim().length < 3) {
      setError("Enter valid Delete PIN and a short reason.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await onConfirm({ pin: pin.trim(), reason: reason.trim() });
      if (!res.ok) {
        setError(res.error ?? "Invalid PIN or deletion blocked");
      } else {
        setPin("");
        setReason("");
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-red-200 bg-white p-6 shadow-2xl"
      >
        <div>
          <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-red-800">
            PIN Delete-Lock
          </span>
          <h3 className="mt-1.5 text-lg font-bold text-stone-900">{title}</h3>
          <p className="text-xs text-stone-600">
            Target: <strong>{targetLabel}</strong>. Enter Security PIN (default:{" "}
            <code>123</code>) to proceed.
          </p>
        </div>

        <label className="block text-xs font-medium text-stone-700">
          Security PIN
          <input
            type="password"
            required
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter PIN (default 123)"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-xs font-medium text-stone-700">
          Reason (Audit Log)
          <input
            type="text"
            required
            minLength={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Duplicate entry / Cancelled by guest"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {busy ? "Verifying..." : "Verify PIN & Delete"}
          </button>
        </div>
      </form>
    </div>
  );
}
