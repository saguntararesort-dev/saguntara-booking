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
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handlePhotoFileSelect(
    file: File | undefined,
    setter: (val: string) => void
  ) {
    if (!file) return;
    setMsg(null);
    setIsError(false);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1000;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setter(canvas.toDataURL("image/jpeg", 0.78));
        }
      };
      if (typeof reader.result === "string") {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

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

  function goToStep(target: 1 | 2 | 3) {
    setMsg(null);
    setIsError(false);
    if (target > 1 && (name.trim().length < 2 || roomNumber.trim().length < 1)) {
      setIsError(true);
      setMsg("Please enter Room Name (at least 2 characters) and Room # first.");
      setStep(1);
      return;
    }
    setStep(target);
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!homestayId) {
      setIsError(true);
      setMsg("Please click 'Save Homestay Settings' in Section 1 above first.");
      return;
    }
    if (name.trim().length < 2 || roomNumber.trim().length < 1) {
      setIsError(true);
      setMsg("Please enter Room Name and Room # in Step 1 first.");
      setStep(1);
      return;
    }
    setSaving(true);
    setMsg(null);
    setIsError(false);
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
        setIsError(true);
        const detailText = data.details
          ? Object.entries(data.details)
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
              .join(" | ")
          : "";
        setMsg(
          detailText
            ? `${data.error ?? "Failed to create room"} (${detailText})`
            : (data.error ?? "Failed to create room")
        );
      } else {
        setIsError(false);
        setMsg(`Room #${data.room.room_number} (${data.room.name}) added!`);
        setName("");
        setRoomNumber("");
        setHeroPhoto("");
        setBathroomPhoto("");
        setBalconyPhoto("");
        setStep(1);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleCreateRoom} className="space-y-4">
      {!homestayId && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
          Step 0 Required: Click <strong>Save Homestay Settings</strong> in
          Section 1 above first so new rooms link to your homestay.
        </div>
      )}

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
            onClick={() => goToStep(s)}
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
              onClick={() => goToStep(2)}
              className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Next: Categorized Photos &rarr;
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <strong>Photo Guide:</strong> Either click{" "}
            <strong>Upload Photo</strong> to pick directly from your phone/PC,
            or paste a <strong>direct image URL</strong> ending in{" "}
            <code>.jpg</code>, <code>.png</code>, or <code>.webp</code> (e.g.
            from Supabase Storage, Cloudinary, ImgBB, or Unsplash). Do not paste
            Google Drive / Instagram webpage links.
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                ["Main Room Photo (Hero)", heroPhoto, setHeroPhoto],
                ["Bathroom Photo (Hygiene Trust)", bathroomPhoto, setBathroomPhoto],
                ["Balcony / View Photo (Optional)", balconyPhoto, setBalconyPhoto],
              ] as const
            ).map(([label, val, setter]) => (
              <div
                key={label}
                className="space-y-2 rounded-xl border border-stone-200 p-3"
              >
                <label className="block text-xs font-medium">
                  {label}
                  <input
                    type="text"
                    placeholder="https://...jpg or upload below"
                    value={val}
                    onChange={(e) => setter(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <label className="cursor-pointer rounded-lg bg-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-800 hover:bg-stone-300">
                    Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        void handlePhotoFileSelect(e.target.files?.[0], setter)
                      }
                    />
                  </label>
                  {val && (
                    <button
                      type="button"
                      onClick={() => setter("")}
                      className="text-[11px] font-semibold text-red-700 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {val && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={val}
                    alt={label}
                    className="h-24 w-full rounded-lg object-cover"
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold"
            >
              &larr; Back
            </button>
            <button
              type="button"
              onClick={() => goToStep(3)}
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
        <p
          className={`rounded-lg p-2.5 text-xs font-semibold ${
            isError
              ? "bg-red-50 text-red-800"
              : "bg-emerald-50 text-emerald-900"
          }`}
        >
          {msg}
        </p>
      )}
    </form>
  );
}
