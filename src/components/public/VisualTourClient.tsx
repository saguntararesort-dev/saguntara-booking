"use client";

import Link from "next/link";
import { useState } from "react";

export interface TourMediaItem {
  id: string;
  category: "ROOMS" | "BATHROOM" | "BALCONY" | "BEACH" | "KITCHEN" | "VIDEO";
  media_type: "PHOTO" | "VIDEO";
  title: string;
  subtitle: string | null;
  media_url: string;
}

const FILTERS = [
  { key: "ALL", label: "All Spaces" },
  { key: "ROOMS", label: "Rooms" },
  { key: "BATHROOM", label: "Bathrooms" },
  { key: "BALCONY", label: "Balcony & Sit-Out" },
  { key: "BEACH", label: "Tarkarli Beach" },
  { key: "KITCHEN", label: "Malvani Kitchen" },
  { key: "VIDEO", label: "Video Walkthroughs" },
];

export default function VisualTourClient({
  items,
}: {
  items: TourMediaItem[];
}) {
  const [activeCat, setActiveCat] = useState("ALL");
  const [copied, setCopied] = useState(false);

  const visible =
    activeCat === "ALL"
      ? items
      : items.filter((s) => s.category === activeCat);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(true);
    }
  }

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-6 border-b border-[#E7E5E4] pb-6 dark:border-[#292524]">
        <div className="max-w-2xl space-y-2">
          <span className="inline-block rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#78350F] dark:bg-[#92400E] dark:text-[#FEF3C7]">
            100% Transparent Property Tour · Tarkarli, Malvan
          </span>
          <h1 className="font-headline text-3xl font-bold text-[#1C1917] sm:text-4xl dark:text-[#F5F5F4]">
            Rooms, Bathrooms, Balcony &amp; House Rules
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            Everything guests check before booking—photos, videos, dining
            timings, and house rules in one shareable page.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="rounded-full bg-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#065F46]"
          >
            {copied ? "Tour Link Copied!" : "Copy WhatsApp Tour Link"}
          </button>
          <Link
            href="/#rooms"
            className="rounded-xl bg-[#92400E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B45309] dark:bg-[#F59E0B] dark:text-[#291300]"
          >
            Book Your Stay (50% Advance)
          </Link>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActiveCat(f.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                activeCat === f.key
                  ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
                  : "border border-[#E7E5E4] bg-[#F5F5F4] text-[#1C1917] dark:border-[#292524] dark:bg-[#292524] dark:text-[#F5F5F4]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((space) => (
            <article
              key={space.id}
              className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-sm dark:border-[#292524] dark:bg-[#1C1917]"
            >
              {space.media_url && space.media_type === "PHOTO" && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={space.media_url}
                  alt={space.title}
                  className="h-48 w-full object-cover"
                />
              )}
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#78350F] dark:bg-[#92400E] dark:text-[#FEF3C7]">
                    {space.category}
                  </span>
                  {space.media_url && space.media_type === "VIDEO" && (
                    <a
                      href={space.media_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-[#92400E] px-3 py-1 text-xs font-semibold text-white"
                    >
                      Watch Video
                    </a>
                  )}
                </div>
                <h2 className="mt-3 text-base font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                  {space.title}
                </h2>
                {space.subtitle && (
                  <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                    {space.subtitle}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <article className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white p-6 dark:border-[#292524] dark:bg-[#1C1917]">
          <h2 className="font-headline text-xl font-bold">
            Food &amp; Nashta Timings
          </h2>
          <ul className="space-y-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
            <li className="flex justify-between">
              <span>Malvani Nashta:</span>
              <span className="font-mono font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                08:00 – 10:00 AM
              </span>
            </li>
            <li className="flex justify-between">
              <span>Fresh Fish Lunch:</span>
              <span className="font-mono font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                01:00 – 02:30 PM
              </span>
            </li>
            <li className="flex justify-between">
              <span>Home Dinner:</span>
              <span className="font-mono font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                08:00 – 10:00 PM
              </span>
            </li>
          </ul>
          <p className="rounded-xl bg-[#FEF3C7] p-3 text-xs font-semibold text-[#78350F]">
            15 hrs advance order for standard menu · 24 hrs for custom feasts.
          </p>
        </article>

        <article className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white p-6 dark:border-[#292524] dark:bg-[#1C1917]">
          <h2 className="font-headline text-xl font-bold">
            Stay &amp; House Rules
          </h2>
          <ul className="space-y-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
            <li>&bull; Check-in 12:00 PM &middot; Check-out 10:00 AM</li>
            <li>&bull; Valid Govt Photo ID required for every adult guest</li>
            <li>&bull; Quiet courtyard hours after 10:30 PM</li>
            <li>&bull; No smoking inside rooms (open garden sit-out only)</li>
          </ul>
        </article>

        <article className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white p-6 dark:border-[#292524] dark:bg-[#1C1917]">
          <h2 className="font-headline text-xl font-bold">What We Provide</h2>
          <ul className="space-y-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
            <li>&bull; 24/7 hot water geyser &amp; fresh cotton towels</li>
            <li>&bull; High-speed Wi-Fi + inverter power backup</li>
            <li>&bull; Free gated car &amp; bike parking inside courtyard</li>
            <li>&bull; 1-Tap AC &harr; Non-AC switchable rooms to save budget</li>
          </ul>
        </article>
      </section>
    </div>
  );
}
