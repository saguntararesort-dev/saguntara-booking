"use client";

import { useState } from "react";

interface DeleteLockModalProps {
  open: boolean;
  entityLabel: string;
  itemName: string;
  onClose: () => void;
  onConfirm: (params: {
    confirmPhrase: string;
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export default function DeleteLockModal({
  open,
  entityLabel,
  itemName,
  onClose,
  onConfirm,
}: DeleteLockModalProps) {
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isPhraseValid =
    confirmPhrase.trim().toUpperCase() === "DELETE" ||
    confirmPhrase.trim().toLowerCase() === itemName.trim().toLowerCase();
  const isReasonValid = reason.trim().length >= 5;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isPhraseValid || !isReasonValid) {
      setError("Type DELETE (or item name) and provide a reason (5+ chars).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await onConfirm({
        confirmPhrase: confirmPhrase.trim(),
        reason: reason.trim(),
      });
      if (!result.ok) {
        setError(result.error ?? "Failed to archive/delete item");
      } else {
        setConfirmPhrase("");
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
        className="w-full max-w-md space-y-4 rounded-2xl border border-red-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-red-800">
              Owner Delete-Lock
            </span>
            <h3 className="mt-1.5 text-lg font-bold text-stone-900">
              Archive / Delete {entityLabel}
            </h3>
            <p className="text-xs text-stone-600">
              Target: <strong>{itemName}</strong>. Historical bookings and
              invoices remain intact (soft-archive), and this action is recorded
              in Audit Logs.
            </p>
          </div>
        </div>

        <label className="block text-xs font-medium text-stone-700">
          Type <code className="rounded bg-stone-100 px-1">DELETE</code> or{" "}
          <code className="rounded bg-stone-100 px-1">{itemName}</code> to
          unlock
          <input
            type="text"
            required
            value={confirmPhrase}
            onChange={(e) => setConfirmPhrase(e.target.value)}
            placeholder="DELETE"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-xs font-medium text-stone-700">
          Mandatory Reason (Audit Trail)
          <textarea
            rows={2}
            required
            minLength={5}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Room under renovation / Seasonal item discontinued"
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
            disabled={busy || !isPhraseValid || !isReasonValid}
            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {busy ? "Archiving..." : "Unlock & Archive"}
          </button>
        </div>
      </form>
    </div>
  );
}
