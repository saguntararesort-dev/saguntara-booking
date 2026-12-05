"use client";

import { useState } from "react";
import { formatInr } from "@/services/pricing";

export interface MenuItemCard {
  id: string;
  category: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  price_paise: number;
  item_type?: string | null;
  cuisine_type?: string | null;
  meal_slot?: string | null;
  unit?: string | null;
  image_url?: string | null;
  isPopular?: boolean;
}

const CATEGORIES = [
  { key: "ALL", label: "All Dishes" },
  { key: "FISH", label: "Fresh Fish" },
  { key: "CHICKEN", label: "Chicken" },
  { key: "VEG", label: "Konkan Veg" },
  { key: "MALVANI_NASHTA", label: "Malvani Nashta" },
];

export default function MalvaniMenuExplorer({
  items,
}: {
  items: MenuItemCard[];
}) {
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [lang, setLang] = useState<"en" | "mr" | "hi">("en");
  const [selectedDish, setSelectedDish] = useState<MenuItemCard | null>(null);

  const filtered =
    activeCategory === "ALL"
      ? items
      : items.filter((item) => item.category === activeCategory);

  const ruleText =
    lang === "mr"
      ? "मालवणी मेन्यू ऑर्डर किमान १५ तास आधी आणि खास विनंती किमान २४ तास आधी देणे आवश्यक आहे."
      : lang === "hi"
        ? "मानक मालवणी भोजन ऑर्डर कम से कम 15 घंटे पहले और कस्टम अनुरोध 24 घंटे पहले दें।"
        : "Standard Malvani menu orders require at least 15 hours advance notice; custom dish requests require 24 hours.";

  return (
    <section id="malvani-menu" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-800">
            Home-Cooked Coastal Kitchen
          </span>
          <h2 className="mt-1 text-2xl font-bold text-stone-900 sm:text-3xl">
            Authentic Malvani Dining
          </h2>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold">
          {(
            [
              ["en", "English"],
              ["mr", "मराठी"],
              ["hi", "हिन्दी"],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`rounded-lg px-3 py-1.5 transition ${
                lang === code
                  ? "bg-amber-800 text-white shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/60 p-4 text-sm text-amber-950 shadow-sm">
        <span className="mr-2 inline-block rounded-full bg-amber-800 px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
          Fresh Catch Rule
        </span>
        {ruleText}
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setActiveCategory(cat.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              activeCategory === cat.key
                ? "bg-stone-900 text-white"
                : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((item) => {
          const primaryName =
            lang === "mr"
              ? item.name_mr
              : lang === "hi"
                ? item.name_hi
                : item.name_en;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedDish(item)}
              className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                    {item.category.replace("_", " ")}
                  </span>
                  {item.isPopular && (
                    <span className="inline-block rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-900">
                      🔥 Most Ordered
                    </span>
                  )}
                </div>
                <h3 className="mt-2.5 text-base font-bold text-stone-900">
                  {primaryName}
                </h3>
                <p className="mt-1 text-xs text-stone-500">
                  {item.name_en} &middot; {item.name_mr}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                <span className="text-lg font-extrabold text-amber-900">
                  {formatInr(item.price_paise)}
                </span>
                <span className="text-[11px] font-medium text-stone-500">
                  {item.meal_slot ? item.meal_slot.replace("_", " ") : "15h pre-order"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {selectedDish && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={() => setSelectedDish(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                    {selectedDish.category.replace("_", " ")}
                  </span>
                  <h3 className="mt-2 text-2xl font-bold text-stone-900">
                    {selectedDish.name_en}
                  </h3>
                  <p className="text-sm text-stone-600">
                    {selectedDish.name_mr} &middot; {selectedDish.name_hi}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDish(null)}
                  className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100"
                >
                  Close
                </button>
              </div>

              {selectedDish.image_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={selectedDish.image_url}
                  alt={selectedDish.name_en}
                  className="h-52 w-full rounded-2xl object-cover"
                />
              )}

              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                {selectedDish.cuisine_type && (
                  <span className="rounded-lg bg-stone-100 px-3 py-1 text-stone-700">
                    {selectedDish.cuisine_type.replace("_", " ")}
                  </span>
                )}
                {selectedDish.meal_slot && (
                  <span className="rounded-lg bg-stone-100 px-3 py-1 text-stone-700">
                    Meal: {selectedDish.meal_slot.replace("_", " ")}
                  </span>
                )}
                <span className="rounded-lg bg-stone-100 px-3 py-1 text-stone-700">
                  Per {selectedDish.unit ?? "PLATE"}
                </span>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
                {ruleText}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-stone-200 pt-4">
              <div>
                <p className="text-xs text-stone-500">Fresh Kitchen Price</p>
                <p className="text-2xl font-extrabold text-amber-900">
                  {formatInr(selectedDish.price_paise)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDish(null)}
                className="rounded-xl bg-amber-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-900"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
