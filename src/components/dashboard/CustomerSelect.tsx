"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search, User } from "lucide-react";

export interface CustomerOption {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  id_type: string | null;
  id_number: string | null;
  hasActiveStay?: boolean;
  activeBookingId?: string | null;
}

export default function CustomerSelect({
  selectedCustomer,
  onSelect,
  placeholder = "Search party by name or mobile...",
}: {
  selectedCustomer: CustomerOption | null;
  onSelect: (customer: CustomerOption | null) => void;
  placeholder?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<CustomerOption[]>([]);
  const [loading, setLoading] = useState(false);

  // Inline create state
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!open || options.length > 0) return;
    let cancelled = false;
    async function loadInitial() {
      setLoading(true);
      try {
        const res = await fetch("/api/dashboard/customers");
        if (res.ok && !cancelled) {
          const data = await res.json();
          setOptions(data.customers ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [open, options.length]);

  const filteredOptions = options.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q)
    );
  });

  async function handleCreateCustomer() {
    if (newName.trim().length < 2) {
      setCreateError("Enter guest full name (min 2 chars).");
      return;
    }
    const digits = newPhone.replace(/[^0-9]/g, "");
    if (digits.length < 10) {
      setCreateError("Enter a valid 10-digit mobile number.");
      return;
    }
    setCreateBusy(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/dashboard/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newName.trim(),
          phone: newPhone.trim(),
          address: newAddress.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error ?? "Failed to create customer");
        return;
      }
      if (data.customer?.id) {
        setOptions((prev) => [
          data.customer,
          ...prev.filter((p) => p.phone !== data.customer.phone),
        ]);
      }
      onSelect(data.customer);
      setCreating(false);
      setOpen(false);
      setQuery("");
    } catch {
      setCreateError("Network error while saving customer.");
    } finally {
      setCreateBusy(false);
    }
  }

  function startInlineCreate() {
    const trimmed = query.trim();
    const isDigits = /^[0-9+\s-]+$/.test(trimmed);
    setNewName(isDigits ? "" : trimmed);
    setNewPhone(isDigits ? trimmed.replace(/[^0-9]/g, "").slice(-10) : "");
    setNewAddress("");
    setCreateError(null);
    setCreating(true);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-left text-sm transition hover:border-amber-600 dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <User className="h-4 w-4 shrink-0 text-stone-400" />
          {selectedCustomer ? (
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-semibold text-stone-900 dark:text-[#F5F5F4]">
                {selectedCustomer.full_name}
              </span>
              <span className="font-mono text-xs text-stone-500 dark:text-[#A8A29E]">
                {selectedCustomer.phone}
              </span>
              {selectedCustomer.hasActiveStay && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Active Stay
                </span>
              )}
            </div>
          ) : (
            <span className="truncate text-stone-400">{placeholder}</span>
          )}
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-[#292524] dark:bg-[#1C1917]">
          <div className="flex items-center gap-2 border-b border-stone-200 px-3 py-2 dark:border-[#292524]">
            <Search className="h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCreating(false);
              }}
              placeholder="Type name or 10-digit phone..."
              className="w-full bg-transparent text-xs text-stone-900 outline-none placeholder:text-stone-400 dark:text-[#F5F5F4]"
            />
          </div>

          {!creating ? (
            <div className="max-h-56 overflow-y-auto p-1.5">
              {loading && (
                <p className="px-3 py-2 text-xs text-stone-400">
                  Searching parties...
                </p>
              )}
              {!loading &&
                filteredOptions.map((c) => {
                  const isSelected = selectedCustomer?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelect(c);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                        isSelected
                          ? "bg-amber-50 text-amber-950 dark:bg-[#292524] dark:text-[#F59E0B]"
                          : "hover:bg-stone-100 dark:hover:bg-[#292524]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-[#F5F5F4]">
                          <span className="truncate">{c.full_name}</span>
                          {c.hasActiveStay && (
                            <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Active Stay
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-stone-500 dark:text-[#A8A29E]">
                          {c.phone}
                          {c.address ? ` · ${c.address}` : ""}
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#92400E] dark:text-[#F59E0B]" />
                      )}
                    </button>
                  );
                })}

              {!loading && (
                <button
                  type="button"
                  onClick={startInlineCreate}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2 text-left text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-[#92400E] dark:bg-[#292524] dark:text-[#F59E0B]"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Create New Customer{" "}
                    {query.trim() ? `"${query.trim()}"` : ""}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 p-3">
              <div className="text-xs font-bold text-stone-900 dark:text-[#F5F5F4]">
                New Party / Customer
              </div>
              <input
                type="text"
                placeholder="Full Name (e.g. Yogesh Paradkar)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCreateCustomer();
                  }
                }}
                className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
              />
              <input
                type="tel"
                placeholder="10-digit Mobile Number"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCreateCustomer();
                  }
                }}
                className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-mono text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
              />
              <input
                type="text"
                placeholder="City / Address (optional)"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCreateCustomer();
                  }
                }}
                className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
              />
              {createError && (
                <p className="text-[11px] font-medium text-red-600">
                  {createError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold dark:border-[#292524] dark:text-[#A8A29E]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={createBusy}
                  onClick={() => void handleCreateCustomer()}
                  className="rounded-lg bg-[#92400E] px-3 py-1 text-xs font-bold text-white hover:bg-[#78350F] disabled:opacity-50 dark:bg-[#F59E0B] dark:text-[#291300]"
                >
                  {createBusy ? "Saving..." : "Save & Select"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
