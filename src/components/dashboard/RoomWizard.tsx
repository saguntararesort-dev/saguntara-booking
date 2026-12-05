"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { RoomCategory } from "@/types/database";

const DEFAULT_AMENITIES = [
  "Wi-Fi",
  "Split AC",
  "Power Backup",
  "Sea View",
  "Free Parking",
  "TV",
  "Fresh Towels",
];

export default function RoomWizard({
  homestayId,
  customAmenities,
}: {
  homestayId: string;
  customAmenities: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Identity & Specs
  const [name, setName] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [category, setCategory] = useState<RoomCategory>("AC");
  const [bedType, setBedType] = useState<
    "KING" | "QUEEN" | "TWIN" | "EXTRA_MATTRESS"
  >("QUEEN");
  const [bathroomType, setBathroomType] = useState<
    "ATTACHED_WESTERN" | "ATTACHED_INDIAN"
  >("ATTACHED_WESTERN");
  const [hasBalcony, setHasBalcony] = useState(false);
  const [maxAdults, setMaxAdults] = useState(2);
  const [maxChildren, setMaxChildren] = useState(1);

  // Step 2: Categorized Media
  const [heroPhoto, setHeroPhoto] = useState("");
  const [bathroomPhoto, setBathroomPhoto] = useState("");
  const [balconyPhoto, setBalconyPhoto] = useState("");

  // Step 3: Amenities & Pricing
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([
    "Wi-Fi",
    "Power Backup",
    "Fresh Towels",
  ]);
  const [newAmenity, setNewAmenity] = useState("");
  const [baseRateRupees, setBaseRateRupees] = useState("3200");
  const [weekendRateRupees, setWeekendRateRupees] = useState("3800");
  const [allowAcSwitch, setAllowAcSwitch] = useState(true);
  const [nonAcRateRupees, setNonAcRateRupees] = useState("2200");
  const [discountEnabled, setDiscountEnabled] = useState(false);
  const [discountPercent, setDiscountPercent] = useState("15");
  const [extraAdultRupees, setExtraAdultRupees] = useState("600");

  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const allAmenityOptions = Array.from(
    new Set([...DEFAULT_AMENITIES, ...customAmenities.map((a) => a.label)])
  );

  function toggleAmenity(label: string) {
    setSelectedAmenities((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label]
    );
  }

  async function handleAddCustomAmenity() {
    if (!newAmenity.trim() || !homestayId) return;
    const res = await fetch("/api/dashboard/settings/amenities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homestayId, label: newAmenity.trim() }),
    });
    if (res.ok) {
      setSelectedAmenities((prev) => [...prev, newAmenity.trim()]);
      setNewAmenity("");
      router.refresh();
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/dashboard/settings/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homestayId,
          name,
          roomNumber,
          category,
          bedType,
          bathroomType,
          hasBalcony,
          maxAdults,
          maxChildren,
          baseRatePaise: Math.round(Number(baseRateRupees) * 100),
          weekendRatePaise: weekendRateRupees
            ? Math.round(Number(weekendRateRupees) * 100)
            : null,
          allowAcSwitch,
          nonAcRatePaise:
            allowAcSwitch && nonAcRateRupees
              ? Math.round(Number(nonAcRateRupees) * 100)
              : null,
          discountEnabled,
          discountPercent: discountEnabled ? Number(discountPercent || 0) : 0,
          extraAdultRatePaise: Math.round(Number(extraAdultRupees || 0) * 100),
          amenities: selectedAmenities,
          photos: {
            hero: heroPhoto || null,
            bathroom: bathroomPhoto || null,
            balcony: balconyPhoto || null,
            gallery: [],
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "Failed to create room");
      } else {
        setMsg(`Room #${data.room.room_number} (${data.room.name}) added!`);
        setName("");
        setRoomNumber("");
        setStep(1);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleCreateRoom} className="space-y-4">
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-100 p-1 text-xs font-semibold dark:bg-stone-800">
        {(
          [
            [1, "1. Identity & Specs"],
            [2, "2. Categorized Photos"],
            [3, "3. Amenities & Pricing"],
          ] as const
        ).map(([s, label]) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            className={`rounded-lg py-2 transition ${
              step === s
                ? "bg-white text-amber-900 shadow-sm dark:bg-stone-900 dark:text-amber-400"
                : "text-stone-600 dark:text-stone-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Room Name (e.g. Sea-Breeze Deluxe)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />
          <input
            type="text"
            required
            placeholder="Room # (e.g. 101)"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as RoomCategory)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          >
            <option value="AC">AC Room</option>
            <option value="NON_AC">Non-AC Room</option>
          </select>
          <select
            value={bedType}
            onChange={(e) =>
              setBedType(
                e.target.value as "KING" | "QUEEN" | "TWIN" | "EXTRA_MATTRESS"
              )
            }
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          >
            <option value="KING">King Bed</option>
            <option value="QUEEN">Queen Bed</option>
            <option value="TWIN">Twin Beds</option>
            <option value="EXTRA_MATTRESS">Extra Mattress</option>
          </select>
          <select
            value={bathroomType}
            onChange={(e) =>
              setBathroomType(
                e.target.value as "ATTACHED_WESTERN" | "ATTACHED_INDIAN"
              )
            }
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          >
            <option value="ATTACHED_WESTERN">Attached Western Bath</option>
            <option value="ATTACHED_INDIAN">Attached Indian Bath</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={hasBalcony}
              onChange={(e) => setHasBalcony(e.target.checked)}
            />
            Sea-View / Palm Balcony
          </label>
          <input
            type="number"
            min={1}
            max={10}
            placeholder="Max Adults"
            value={maxAdults}
            onChange={(e) => setMaxAdults(Number(e.target.value))}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />
          <input
            type="number"
            min={0}
            max={10}
            placeholder="Max Children"
            value={maxChildren}
            onChange={(e) => setMaxChildren(Number(e.target.value))}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
          />
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Next: Categorized Photos &rarr;
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium">
            Main Room Photo (Hero URL)
            <input
              type="url"
              placeholder="https://..."
              value={heroPhoto}
              onChange={(e) => setHeroPhoto(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
            />
          </label>
          <label className="text-xs font-medium">
            Bathroom Photo (Hygiene Trust)
            <input
              type="url"
              placeholder="https://..."
              value={bathroomPhoto}
              onChange={(e) => setBathroomPhoto(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
            />
          </label>
          <label className="text-xs font-medium">
            Balcony / View Photo (Optional)
            <input
              type="url"
              placeholder="https://..."
              value={balconyPhoto}
              onChange={(e) => setBalconyPhoto(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
            />
          </label>
          <div className="sm:col-span-3 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold"
            >
              &larr; Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Next: Amenities &amp; Pricing &rarr;
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {allAmenityOptions.map((label) => (
              <label
                key={label}
                className="flex items-center gap-1.5 rounded-full border border-stone-200 px-3 py-1 text-xs font-medium"
              >
                <input
                  type="checkbox"
                  checked={selectedAmenities.includes(label)}
                  onChange={() => toggleAmenity(label)}
                />
                {label}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="+ Add Custom Amenity (e.g. Geyser)"
              value={newAmenity}
              onChange={(e) => setNewAmenity(e.target.value)}
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-800"
            />
            <button
              type="button"
              onClick={handleAddCustomAmenity}
              className="rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Save Tag
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium">
              Weekday Rate (INR)
              <input
                type="number"
                required
                min={100}
                value={baseRateRupees}
                onChange={(e) => setBaseRateRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
            </label>
            <label className="text-xs font-medium">
              Weekend Rate (Fri-Sun INR)
              <input
                type="number"
                min={100}
                value={weekendRateRupees}
                onChange={(e) => setWeekendRateRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-medium">
              <input
                type="checkbox"
                checked={allowAcSwitch}
                onChange={(e) => setAllowAcSwitch(e.target.checked)}
              />
              Customer AC &harr; Non-AC Switch
            </label>
            {allowAcSwitch && (
              <label className="text-xs font-medium">
                Low-Cost Non-AC Rate (INR)
                <input
                  type="number"
                  min={100}
                  value={nonAcRateRupees}
                  onChange={(e) => setNonAcRateRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
                />
              </label>
            )}
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={discountEnabled}
                onChange={(e) => setDiscountEnabled(e.target.checked)}
              />
              Enable Price Anchoring Discount
            </label>
            {discountEnabled && (
              <label className="text-xs font-medium">
                Discount % (0-80)
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
                />
              </label>
            )}
            <label className="text-xs font-medium">
              Extra Adult Rate (INR)
              <input
                type="number"
                min={0}
                value={extraAdultRupees}
                onChange={(e) => setExtraAdultRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
            </label>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold"
            >
              &larr; Back
            </button>
            <button
              type="submit"
              disabled={!homestayId || saving}
              className="rounded-lg bg-amber-800 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50"
            >
              {saving ? "Saving Room..." : "Create Room in Inventory"}
            </button>
          </div>
        </div>
      )}

      {msg && (
        <p className="rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-900">
          {msg}
        </p>
      )}
    </form>
  );
}
