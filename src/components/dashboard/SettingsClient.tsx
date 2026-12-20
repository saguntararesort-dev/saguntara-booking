"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatInr } from "@/services/pricing";
import type { RoomCategory } from "@/types/database";
import RoomWizard from "./RoomWizard";
import InventoryManager, { type InventoryMenuItem } from "./InventoryManager";
import DeleteLockModal from "./DeleteLockModal";

interface AuditLogRow {
  id: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  reason: string;
  created_at: string;
}

interface HomestayData {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  email: string | null;
  tagline?: string | null;
  hero_subtitle?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  google_maps_url?: string | null;
  gst_enabled?: boolean;
  gstin?: string | null;
  google_review_url?: string | null;
  per_kg_cooking_rate_paise?: number;
  upi_id?: string | null;
  upi_payee_name?: string | null;
  check_in_time: string;
  check_out_time: string;
  food_rules_en: string;
  food_rules_hi: string;
  food_rules_mr: string;
  booking_policy?: string;
  cancellation_policy?: string;
  terms_text?: string;
}

interface LocationSuggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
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
  initialWholesalers = [],
  initialAuditLogs = [],
}: {
  initialHomestay: HomestayData | null;
  initialRooms: RoomData[];
  initialMenu: InventoryMenuItem[];
  initialMedia?: MediaData[];
  initialCustomAmenities?: { id: string; label: string }[];
  initialWholesalers?: { id: string; name: string; phone: string | null }[];
  initialAuditLogs?: AuditLogRow[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "profile" | "rooms" | "inventory" | "media" | "ical_audit"
  >("profile");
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
  const [hsTagline, setHsTagline] = useState(
    initialHomestay?.tagline ?? "Coastal Konkan · Authentic Hospitality"
  );
  const [hsHeroSubtitle, setHsHeroSubtitle] = useState(
    initialHomestay?.hero_subtitle ??
      "Wake up to coconut palms and coastal breezes. Reserve your AC or Non-AC room with just 50% Razorpay advance, instant 15-minute checkout protection, and home-cooked Malvani meals."
  );
  const [latitude, setLatitude] = useState<number | null>(
    initialHomestay?.latitude ?? 16.0124
  );
  const [longitude, setLongitude] = useState<number | null>(
    initialHomestay?.longitude ?? 73.4897
  );
  const [googleMapsUrl, setGoogleMapsUrl] = useState(
    initialHomestay?.google_maps_url ?? ""
  );
  const [gstEnabled, setGstEnabled] = useState(
    initialHomestay?.gst_enabled ?? false
  );
  const [gstin, setGstin] = useState(initialHomestay?.gstin ?? "");
  const [upiId, setUpiId] = useState(
    initialHomestay?.upi_id ?? "abhivengurlekar3357@okicici"
  );
  const [upiPayeeName, setUpiPayeeName] = useState(
    initialHomestay?.upi_payee_name ?? "Saguntara Beach Homestay"
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    initialHomestay?.google_review_url ?? ""
  );
  const [deletePin, setDeletePin] = useState("");
  const [perKgCookingRupees, setPerKgCookingRupees] = useState(
    String((initialHomestay?.per_kg_cooking_rate_paise ?? 25000) / 100)
  );
  const [deleteRoomTarget, setDeleteRoomTarget] = useState<RoomData | null>(
    null
  );
  const [icalRoomId, setIcalRoomId] = useState(initialRooms[0]?.id ?? "");
  const [icalSource, setIcalSource] = useState<"AIRBNB" | "BOOKING_COM" | "ICAL">(
    "AIRBNB"
  );
  const [icalUrl, setIcalUrl] = useState("");
  const [icalMsg, setIcalMsg] = useState<string | null>(null);
  const [locationSuggestions, setLocationSuggestions] = useState<
    LocationSuggestion[]
  >([]);
  const [searchingLocation, setSearchingLocation] = useState(false);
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
  const [hsError, setHsError] = useState(false);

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

  async function searchLocationSuggestions(query: string) {
    setHsAddress(query);
    if (query.trim().length < 3) {
      setLocationSuggestions([]);
      return;
    }
    setSearchingLocation(true);
    try {
      const res = await fetch(
        `/api/dashboard/geocode?q=${encodeURIComponent(query)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: LocationSuggestion[] };
        setLocationSuggestions(data.results ?? []);
      }
    } catch {
      // Ignore network errors when offline
    } finally {
      setSearchingLocation(false);
    }
  }

  function selectLocationSuggestion(s: LocationSuggestion) {
    const lat = Number(s.lat);
    const lon = Number(s.lon);
    setHsAddress(s.display_name.slice(0, 240));
    setLatitude(lat);
    setLongitude(lon);
    setGoogleMapsUrl(`https://www.google.com/maps?q=${lat},${lon}`);
    setLocationSuggestions([]);
  }

  function useCurrentGpsLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lon = Number(pos.coords.longitude.toFixed(6));
      setLatitude(lat);
      setLongitude(lon);
      setGoogleMapsUrl(`https://www.google.com/maps?q=${lat},${lon}`);
    });
  }

  async function saveHomestay(e: React.FormEvent) {
    e.preventDefault();
    setHsMsg(null);
    setHsError(false);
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
        tagline: hsTagline,
        heroSubtitle: hsHeroSubtitle,
        latitude,
        longitude,
        googleMapsUrl,
        gstEnabled,
        gstin,
        googleReviewUrl,
        deletePin: deletePin.trim() || undefined,
        perKgCookingRatePaise: Math.max(
          0,
          Math.round((Number(perKgCookingRupees) || 0) * 100)
        ),
        upiId,
        upiPayeeName,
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
      setHsError(true);
      const detailText = data.details
        ? Object.entries(data.details)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
            .join(" | ")
        : "";
      setHsMsg(
        detailText
          ? `${data.error ?? "Failed to save homestay settings"} (${detailText})`
          : (data.error ?? "Failed to save homestay settings")
      );
    } else {
      setHsError(false);
      setHomestayId(data.homestay.id);
      setHsMsg("Homestay settings saved & synced to public booking site!");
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

  async function handleIcalSync(e: React.FormEvent) {
    e.preventDefault();
    setIcalMsg(null);
    const res = await fetch("/api/dashboard/settings/ical", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        homestayId,
        roomId: icalRoomId,
        source: icalSource,
        icalUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setIcalMsg(data.error ?? "Failed to sync iCal feed");
    } else {
      setIcalMsg(`Synced ${data.importedCount} external calendar blocks!`);
      setIcalUrl("");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Settings &amp; Master Management
        </h1>
        <p className="text-sm text-stone-600">
          Configure homestay profile, rooms, polymorphic inventory, visual tour,
          OTA iCal sync, and security audit logs.
        </p>
      </div>

      {/* 5-Tab Settings Navigation */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-stone-200 bg-white p-2 shadow-xs">
        {(
          [
            ["profile", "1. Profile, Map & Policies"],
            ["rooms", "2. Rooms Manager"],
            ["inventory", "3. Food & Retail Inventory"],
            ["media", "4. Visual Tour & Media"],
            ["ical_audit", "5. OTA iCal & Audit Logs"],
          ] as const
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => setActiveTab(tabKey)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === tabKey
                ? "bg-amber-800 text-white shadow-xs"
                : "text-stone-700 hover:bg-stone-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. Homestay Profile */}
      {activeTab === "profile" && (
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
          <div className="relative sm:col-span-2">
            <input
              type="text"
              required
              placeholder="Type location / village / beach (auto-suggests places)"
              value={hsAddress}
              onChange={(e) => void searchLocationSuggestions(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            {searchingLocation && (
              <span className="absolute right-3 top-2.5 text-[11px] text-stone-500">
                Searching...
              </span>
            )}
            {locationSuggestions.length > 0 && (
              <ul className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-stone-200 bg-white shadow-lg">
                {locationSuggestions.map((s) => (
                  <li key={s.place_id}>
                    <button
                      type="button"
                      onClick={() => selectLocationSuggestion(s)}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-amber-50"
                    >
                      📍 {s.display_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <input
            type="email"
            placeholder="Email"
            value={hsEmail}
            onChange={(e) => setHsEmail(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Public Site Tagline (e.g. Coastal Konkan · Authentic Hospitality)"
            value={hsTagline}
            onChange={(e) => setHsTagline(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm sm:col-span-2 lg:col-span-3"
          />
          <textarea
            rows={2}
            placeholder="Public Site Hero Subtitle"
            value={hsHeroSubtitle}
            onChange={(e) => setHsHeroSubtitle(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-xs sm:col-span-2 lg:col-span-3"
          />
          <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:col-span-2 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-700">
                Exact Map Pin ({latitude?.toFixed(4) ?? "—"},{" "}
                {longitude?.toFixed(4) ?? "—"})
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void searchLocationSuggestions(hsAddress)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                >
                  🔍 Find Address on Map
                </button>
                <button
                  type="button"
                  onClick={useCurrentGpsLocation}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                >
                  📍 Use My Current GPS
                </button>
                {googleMapsUrl && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:underline"
                  >
                    Open in Google Maps ↗
                  </a>
                )}
              </div>
            </div>
            <input
              type="url"
              placeholder="Google Maps Link (optional — auto-filled when you pick a location)"
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
            />
            {latitude !== null && longitude !== null && (
              <iframe
                title="Homestay Map Preview"
                className="h-40 w-full rounded-lg border border-stone-200"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${longitude - 0.015}%2C${latitude - 0.01}%2C${longitude + 0.015}%2C${latitude + 0.01}&layer=mapnik&marker=${latitude}%2C${longitude}`}
              />
            )}
          </div>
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
            <label className="text-xs font-medium text-stone-700">
              Google Review URL (sent post-checkout)
              <input
                type="url"
                placeholder="https://g.page/r/..."
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:col-span-2 lg:col-span-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-stone-800">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                />
                Enable GST Tax Breakdown on Invoices (CGST + SGST)
              </label>
              {gstEnabled && (
                <input
                  type="text"
                  placeholder="GSTIN (e.g. 27ABCDE1234F1Z5)"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs uppercase"
                />
              )}
            </div>
            <label className="text-xs font-medium text-stone-700">
              Delete-Lock Security PIN (leave blank to keep current; default: 123)
              <input
                type="password"
                placeholder="New PIN (3-12 chars)"
                value={deletePin}
                onChange={(e) => setDeletePin(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-stone-700">
              Default Per-Kg Cooking Rate (INR/kg for Guest-Brought Fish)
              <input
                type="number"
                min={0}
                value={perKgCookingRupees}
                onChange={(e) => setPerKgCookingRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
              <label className="text-xs font-medium text-stone-700">
                UPI ID for Bill Payment QR
                <input
                  type="text"
                  placeholder="e.g. abhivengurlekar3357@okicici"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value.trim())}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="text-xs font-medium text-stone-700">
                UPI Payee Name
                <input
                  type="text"
                  placeholder="Saguntara Beach Homestay"
                  value={upiPayeeName}
                  onChange={(e) => setUpiPayeeName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
        >
          Save Homestay Settings
        </button>
        {hsMsg && (
          <p
            className={`text-sm font-medium ${
              hsError ? "text-red-700" : "text-emerald-800"
            }`}
          >
            {hsMsg}
          </p>
        )}
      </form>
      )}

      {/* 2. Rooms Management */}
      {activeTab === "rooms" && (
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
                <button
                  type="button"
                  onClick={() => setDeleteRoomTarget(r)}
                  className="rounded bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Archive
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* 3. Polymorphic Inventory, Malvani Menu & Daily Waste Logger */}
      {activeTab === "inventory" && (
      <InventoryManager
        homestayId={homestayId}
        items={initialMenu}
        initialWholesalers={initialWholesalers}
      />
      )}

      {/* 4. Property Photos & Videos Tour Manager */}
      {activeTab === "media" && (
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
      )}

      {/* 5. OTA iCal Sync & Security Audit Logs */}
      {activeTab === "ical_audit" && (
        <div className="space-y-6">
          <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-stone-900">
              OTA Calendar Sync (Airbnb / Booking.com `.ics`)
            </h2>
            <p className="text-xs text-stone-600">
              Share your room&apos;s `.ics` export URL with Airbnb/Booking.com,
              or paste their `.ics` URL below to block OTA dates.
            </p>
            <div className="space-y-1.5">
              {initialRooms.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs"
                >
                  <span className="font-semibold">
                    Room #{r.room_number} ({r.name}) Export URL:
                  </span>
                  <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-amber-900">
                    /api/ical/{r.id}
                  </code>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleIcalSync}
              className="grid grid-cols-1 gap-3 sm:grid-cols-4"
            >
              <select
                value={icalRoomId}
                onChange={(e) => setIcalRoomId(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
              >
                {initialRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room #{r.room_number} ({r.name})
                  </option>
                ))}
              </select>
              <select
                value={icalSource}
                onChange={(e) =>
                  setIcalSource(
                    e.target.value as "AIRBNB" | "BOOKING_COM" | "ICAL"
                  )
                }
                className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
              >
                <option value="AIRBNB">Airbnb</option>
                <option value="BOOKING_COM">Booking.com</option>
                <option value="ICAL">Other iCal</option>
              </select>
              <input
                type="url"
                required
                placeholder="https://.../calendar.ics"
                value={icalUrl}
                onChange={(e) => setIcalUrl(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2 text-xs sm:col-span-2"
              />
              <button
                type="submit"
                disabled={!homestayId || !icalRoomId}
                className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-50 sm:col-span-4"
              >
                Sync External iCal Calendar
              </button>
            </form>
            {icalMsg && (
              <p className="text-xs font-semibold text-emerald-800">{icalMsg}</p>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-stone-900">
              Security &amp; Financial Audit Logs (Read-Only)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50 text-stone-600">
                  <tr>
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Entity</th>
                    <th className="px-3 py-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {initialAuditLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-6 text-center text-stone-500"
                      >
                        No audit events logged yet.
                      </td>
                    </tr>
                  ) : (
                    initialAuditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2 font-mono">
                          {new Date(log.created_at).toLocaleString("en-IN")}
                        </td>
                        <td className="px-3 py-2 uppercase">{log.actor_role}</td>
                        <td className="px-3 py-2 font-semibold">{log.action}</td>
                        <td className="px-3 py-2">{log.entity_type}</td>
                        <td className="px-3 py-2">{log.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <DeleteLockModal
        open={Boolean(deleteRoomTarget)}
        entityLabel="Room"
        itemName={deleteRoomTarget?.name ?? ""}
        onClose={() => setDeleteRoomTarget(null)}
        onConfirm={async ({ confirmPhrase, reason }) => {
          if (!deleteRoomTarget) return { ok: false, error: "No room selected" };
          const res = await fetch("/api/dashboard/settings/rooms", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: deleteRoomTarget.id,
              confirmPhrase,
              reason,
            }),
          });
          const data = await res.json();
          if (!res.ok) return { ok: false, error: data.error };
          router.refresh();
          return { ok: true };
        }}
      />
    </div>
  );
}
