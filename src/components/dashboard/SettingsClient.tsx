"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatInr } from "@/services/pricing";
import type { RoomCategory } from "@/types/database";
import RoomWizard from "./RoomWizard";
import InventoryManager, { type InventoryMenuItem } from "./InventoryManager";

interface HomestayData {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  email: string | null;
  check_in_time: string;
  check_out_time: string;
  food_rules_en: string;
  food_rules_hi: string;
  food_rules_mr: string;
  booking_policy?: string;
  cancellation_policy?: string;
  terms_text?: string;
}

interface RoomData {
  id: string;
  name: string;
  room_number: string;
  category: RoomCategory;
  base_rate_paise: number;
  allow_ac_switch?: boolean;
  non_ac_rate_paise?: number | null;
  extra_adult_rate_paise: number;
  max_adults: number;
  max_children: number;
  amenities: string[];
  image_url?: string | null;
  is_active: boolean;
}

interface MediaData {
  id: string;
  category: "ROOMS" | "BATHROOM" | "BALCONY" | "BEACH" | "KITCHEN" | "VIDEO";
  media_type: "PHOTO" | "VIDEO";
  title: string;
  subtitle: string | null;
  media_url: string;
  is_active: boolean;
}

export default function SettingsClient({
  initialHomestay,
  initialRooms,
  initialMenu,
  initialMedia = [],
  initialCustomAmenities = [],
}: {
  initialHomestay: HomestayData | null;
  initialRooms: RoomData[];
  initialMenu: InventoryMenuItem[];
  initialMedia?: MediaData[];
  initialCustomAmenities?: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [homestayId, setHomestayId] = useState(initialHomestay?.id ?? "");
  const [hsName, setHsName] = useState(
    initialHomestay?.name ?? "Saguntara Homestay"
  );
  const [hsSlug, setHsSlug] = useState(
    initialHomestay?.slug ?? "saguntara-homestay"
  );
  const [hsAddress, setHsAddress] = useState(
    initialHomestay?.address ?? "Coastal Konkan, Sindhudurg, Maharashtra"
  );
  const [hsPhone, setHsPhone] = useState(
    initialHomestay?.phone ?? "+919876543210"
  );
  const [hsEmail, setHsEmail] = useState(initialHomestay?.email ?? "");
  const [checkInTime, setCheckInTime] = useState(
    initialHomestay?.check_in_time?.slice(0, 5) ?? "12:00"
  );
  const [checkOutTime, setCheckOutTime] = useState(
    initialHomestay?.check_out_time?.slice(0, 5) ?? "10:00"
  );
  const [foodRulesEn, setFoodRulesEn] = useState(
    initialHomestay?.food_rules_en ??
      "Standard Malvani menu orders require 15 hours advance notice; custom requests require 24 hours."
  );
  const [foodRulesHi, setFoodRulesHi] = useState(
    initialHomestay?.food_rules_hi ??
      "मानक मालवणी भोजन ऑर्डर कम से कम 15 घंटे पहले और कस्टम अनुरोध 24 घंटे पहले दें।"
  );
  const [foodRulesMr, setFoodRulesMr] = useState(
    initialHomestay?.food_rules_mr ??
      "मालवणी मेन्यू ऑर्डर किमान १५ तास आधी आणि खास विनंती किमान २४ तास आधी देणे आवश्यक आहे."
  );
  const [bookingPolicy, setBookingPolicy] = useState(
    initialHomestay?.booking_policy ??
      "A 50% advance payment confirms your room immediately. Remaining 50% and food charges are payable at check-in/check-out."
  );
  const [cancellationPolicy, setCancellationPolicy] = useState(
    initialHomestay?.cancellation_policy ??
      "7+ days before check-in: 100% advance refund. 3-6 days: 50% refund or free reschedule. Under 72 hours: non-refundable."
  );
  const [termsText, setTermsText] = useState(
    initialHomestay?.terms_text ??
      "Valid government photo ID is mandatory at check-in. Quiet hours begin at 10:30 PM."
  );
  const [hsMsg, setHsMsg] = useState<string | null>(null);

  // Room inline quick-edit state
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [editRateRupees, setEditRateRupees] = useState("");
  const [editNonAcRupees, setEditNonAcRupees] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");

  // Media form state
  const [mediaCategory, setMediaCategory] = useState<MediaData["category"]>("ROOMS");
  const [mediaType, setMediaType] = useState<"PHOTO" | "VIDEO">("PHOTO");
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaSubtitle, setMediaSubtitle] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaMsg, setMediaMsg] = useState<string | null>(null);

  async function saveHomestay(e: React.FormEvent) {
    e.preventDefault();
    setHsMsg(null);
    const res = await fetch("/api/dashboard/settings/homestay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: homestayId || undefined,
        name: hsName,
        slug: hsSlug,
        address: hsAddress,
        phone: hsPhone,
        email: hsEmail,
        checkInTime,
        checkOutTime,
        foodRulesEn,
        foodRulesHi,
        foodRulesMr,
        bookingPolicy,
        cancellationPolicy,
        termsText,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setHsMsg(data.error ?? "Failed to save homestay settings");
    } else {
      setHomestayId(data.homestay.id);
      setHsMsg("Homestay settings saved!");
      router.refresh();
    }
  }

  async function toggleRoom(roomId: string, isActive: boolean) {
    await fetch("/api/dashboard/settings/rooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, isActive }),
    });
    router.refresh();
  }

  async function saveRoomRates(roomId: string) {
    await fetch("/api/dashboard/settings/rooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId,
        baseRatePaise: Math.round(Number(editRateRupees) * 100),
        nonAcRatePaise: editNonAcRupees
          ? Math.round(Number(editNonAcRupees) * 100)
          : null,
        imageUrl: editImageUrl || null,
      }),
    });
    setEditingRoomId(null);
    router.refresh();
  }

  async function addMedia(e: React.FormEvent) {
    e.preventDefault();
    setMediaMsg(null);
    const res = await fetch("/api/dashboard/settings/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        homestayId,
        category: mediaCategory,
        mediaType,
        title: mediaTitle,
        subtitle: mediaSubtitle || undefined,
        mediaUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMediaMsg(data.error ?? "Failed to add photo/video");
    } else {
      setMediaMsg(`Added "${data.media.title}" to Visual Tour!`);
      setMediaTitle("");
      setMediaSubtitle("");
      setMediaUrl("");
      router.refresh();
    }
  }

  async function toggleMedia(mediaId: string, isActive: boolean) {
    await fetch("/api/dashboard/settings/media", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaId, isActive }),
    });
    router.refresh();
  }

  async function deleteMedia(mediaId: string) {
    await fetch(`/api/dashboard/settings/media?id=${encodeURIComponent(mediaId)}`, {
      method: "DELETE",
    });
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Owner Setup: Homestay, Rooms &amp; Malvani Services
        </h1>
        <p className="text-sm text-stone-600">
          Configure homestay profile, add AC/Non-AC rooms, and manage Malvani
          menu items.
        </p>
      </div>

      {/* 1. Homestay Profile */}
      <form
        onSubmit={saveHomestay}
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-stone-900">
          1. Homestay Profile &amp; Multilingual Food Rules
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Homestay Name"
            value={hsName}
            onChange={(e) => setHsName(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Slug (e.g. saguntara-homestay)"
            value={hsSlug}
            onChange={(e) => setHsSlug(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Phone"
            value={hsPhone}
            onChange={(e) => setHsPhone(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Address"
            value={hsAddress}
            onChange={(e) => setHsAddress(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            type="email"
            placeholder="Email"
            value={hsEmail}
            onChange={(e) => setHsEmail(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <label className="text-xs text-stone-600">
            Check-In Time
            <input
              type="time"
              value={checkInTime}
              onChange={(e) => setCheckInTime(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs text-stone-600">
            Check-Out Time
            <input
              type="time"
              value={checkOutTime}
              onChange={(e) => setCheckOutTime(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <textarea
            rows={2}
            value={foodRulesEn}
            onChange={(e) => setFoodRulesEn(e.target.value)}
            placeholder="Food Rules (English)"
            className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={foodRulesHi}
            onChange={(e) => setFoodRulesHi(e.target.value)}
            placeholder="Food Rules (Hindi)"
            className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={foodRulesMr}
            onChange={(e) => setFoodRulesMr(e.target.value)}
            placeholder="Food Rules (Marathi)"
            className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-stone-700">
            Booking Policy
            <textarea
              rows={2}
              value={bookingPolicy}
              onChange={(e) => setBookingPolicy(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-medium text-stone-700">
            Cancellation &amp; Refund Policy
            <textarea
              rows={2}
              value={cancellationPolicy}
              onChange={(e) => setCancellationPolicy(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-medium text-stone-700">
            Terms &amp; House Rules
            <textarea
              rows={2}
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </label>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
        >
          Save Homestay Settings
        </button>
        {hsMsg && <p className="text-sm font-medium text-emerald-800">{hsMsg}</p>}
      </form>

      {/* 2. Rooms Management */}
      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-900">
          2. Add &amp; Manage Rooms (3-Step Wizard + AC / Non-AC)
        </h2>
        <RoomWizard
          homestayId={homestayId}
          customAmenities={initialCustomAmenities}
        />

        <div className="divide-y divide-stone-100">
          {initialRooms.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
            >
              <div>
                <strong>
                  #{r.room_number} {r.name}
                </strong>{" "}
                ({r.category}) &middot; {formatInr(r.base_rate_paise)}/night
                {r.non_ac_rate_paise ? (
                  <span className="ml-2 text-xs text-emerald-700">
                    (Non-AC switch: {formatInr(r.non_ac_rate_paise)})
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {editingRoomId === r.id ? (
                  <>
                    <input
                      type="number"
                      placeholder="AC Rate"
                      value={editRateRupees}
                      onChange={(e) => setEditRateRupees(e.target.value)}
                      className="w-24 rounded border border-stone-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Non-AC"
                      value={editNonAcRupees}
                      onChange={(e) => setEditNonAcRupees(e.target.value)}
                      className="w-24 rounded border border-stone-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="url"
                      placeholder="Photo URL"
                      value={editImageUrl}
                      onChange={(e) => setEditImageUrl(e.target.value)}
                      className="w-40 rounded border border-stone-300 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => saveRoomRates(r.id)}
                      className="rounded bg-amber-800 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoomId(r.id);
                      setEditRateRupees(String(r.base_rate_paise / 100));
                      setEditNonAcRupees(
                        r.non_ac_rate_paise
                          ? String(r.non_ac_rate_paise / 100)
                          : ""
                      );
                      setEditImageUrl(r.image_url ?? "");
                    }}
                    className="rounded border border-stone-300 px-2.5 py-1 text-xs font-semibold text-stone-700"
                  >
                    Edit Price / Photo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggleRoom(r.id, !r.is_active)}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    r.is_active
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-stone-200 text-stone-700"
                  }`}
                >
                  {r.is_active ? "Active (Click to Pause)" : "Paused"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Polymorphic Inventory, Malvani Menu & Daily Waste Logger */}
      <InventoryManager homestayId={homestayId} items={initialMenu} />

      {/* 4. Property Photos & Videos Tour Manager */}
      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-900">
          4. Customize Visual Tour Photos &amp; Videos (/tour)
        </h2>
        <form
          onSubmit={addMedia}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <select
            value={mediaCategory}
            onChange={(e) =>
              setMediaCategory(e.target.value as MediaData["category"])
            }
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="ROOMS">Rooms</option>
            <option value="BATHROOM">Bathrooms</option>
            <option value="BALCONY">Balcony &amp; Sit-Out</option>
            <option value="BEACH">Tarkarli Beach</option>
            <option value="KITCHEN">Malvani Kitchen</option>
            <option value="VIDEO">Video Walkthrough</option>
          </select>
          <select
            value={mediaType}
            onChange={(e) =>
              setMediaType(e.target.value as "PHOTO" | "VIDEO")
            }
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="PHOTO">Photo</option>
            <option value="VIDEO">Video</option>
          </select>
          <input
            type="text"
            required
            placeholder="Title (e.g. Private Palm Balcony)"
            value={mediaTitle}
            onChange={(e) => setMediaTitle(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Subtitle (e.g. Shaded cane seating)"
            value={mediaSubtitle}
            onChange={(e) => setMediaSubtitle(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="url"
            required
            placeholder="Image or Video URL (https://...)"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <button
            type="submit"
            disabled={!homestayId}
            className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50 sm:col-span-2 lg:col-span-3"
          >
            {homestayId ? "Add Photo / Video to Tour" : "Save Homestay Profile First"}
          </button>
        </form>
        {mediaMsg && (
          <p className="text-sm font-medium text-emerald-800">{mediaMsg}</p>
        )}

        <div className="divide-y divide-stone-100">
          {initialMedia.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
            >
              <div>
                <strong>{item.title}</strong> ({item.category} &middot;{" "}
                {item.media_type})
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleMedia(item.id, !item.is_active)}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    item.is_active
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-stone-200 text-stone-700"
                  }`}
                >
                  {item.is_active ? "Visible" : "Hidden"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteMedia(item.id)}
                  className="rounded bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
