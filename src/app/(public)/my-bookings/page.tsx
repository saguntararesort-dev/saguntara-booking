"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function MyBookingsPage() {
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
        },
      });
      if (error) {
        setMessage(error.message);
      } else {
        setOtpSent(true);
        setMessage("One-time passcode sent to your email.");
      }
    } catch {
      setMessage("Unable to send OTP. Check Supabase configuration.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: "email",
      });
      if (error) {
        setMessage(error.message);
      } else {
        setMessage("Verified! Reloading your bookings...");
        window.location.reload();
      }
    } catch {
      setMessage("Unable to verify OTP.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-bold text-stone-900">
        Guest Portal — My Bookings
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        Sign in with a one-time passcode (OTP) to view your confirmed stays,
        50% advance receipts, and pre-order Malvani meals (15h standard / 24h
        custom).
      </p>

      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <label className="block text-sm font-medium text-stone-700">
              Email Address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="guest@example.com"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-amber-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <label className="block text-sm font-medium text-stone-700">
              Enter 6-digit OTP sent to {email}
              <input
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-amber-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & View Bookings"}
            </button>
          </form>
        )}

        {message && (
          <p className="mt-4 rounded-lg bg-stone-100 p-3 text-sm text-stone-800">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
