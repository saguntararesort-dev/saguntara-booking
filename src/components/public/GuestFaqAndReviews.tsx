"use client";

import { useState } from "react";

const FAQS = [
  {
    q: "How does the 50% advance payment work?",
    a: "You only pay 50% online via Razorpay to lock your room immediately. The remaining 50% plus any Malvani meal charges are settled comfortably at check-in or check-out.",
  },
  {
    q: "What happens during the 15-minute soft lock?",
    a: "When you proceed to payment, your selected room and dates are exclusively held for 15 minutes so nobody else can book them while you complete checkout.",
  },
  {
    q: "How do I pre-order Malvani meals?",
    a: "After booking, sign in to My Bookings with your email OTP and place your meal order at least 15 hours in advance (or 24 hours for custom dishes) so we can source fresh coastal catch.",
  },
  {
    q: "What ID proof is required at check-in?",
    a: "All guests carry a valid government photo ID (Aadhaar, Passport, Driving License, or Voter ID) for quick statutory registration at check-in.",
  },
];

export default function GuestFaqAndReviews() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="grid grid-cols-1 gap-8 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:grid-cols-2 lg:p-8">
      <div className="space-y-4">
        <span className="text-xs font-semibold uppercase tracking-widest text-amber-800">
          Guest Experiences
        </span>
        <h2 className="text-2xl font-bold text-stone-900">
          Peaceful Konkan Stays, Zero Surprises
        </h2>
        <div className="space-y-3">
          <blockquote className="rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
            &ldquo;Spotless AC rooms, super smooth 50% advance booking, and the
            Surmai Thali tasted just like home. Will definitely visit
            again!&rdquo;
            <footer className="mt-2 text-xs font-semibold text-stone-900">
              — Rohan &amp; Sneha Deshmukh, Pune
            </footer>
          </blockquote>
          <blockquote className="rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
            &ldquo;Loved receiving our booking confirmation in Marathi on
            WhatsApp and transparent billing at checkout.&rdquo;
            <footer className="mt-2 text-xs font-semibold text-stone-900">
              — Kulkarni Family, Mumbai
            </footer>
          </blockquote>
        </div>
      </div>

      <div className="space-y-3">
        <span className="text-xs font-semibold uppercase tracking-widest text-amber-800">
          Frequently Asked Questions
        </span>
        <div className="divide-y divide-stone-200 rounded-2xl border border-stone-200">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="p-4">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between text-left text-sm font-semibold text-stone-900"
                >
                  <span>{item.q}</span>
                  <span className="ml-3 text-amber-800">
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && (
                  <p className="mt-2 text-xs leading-relaxed text-stone-600">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
