"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface BookingAlert {
  id: string;
  bookingCode: string;
  guestName: string;
  source: string;
  status: string;
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore autoplay restrictions before user interaction
  }
}

export default function RealtimeBookingAlert() {
  const [alert, setAlert] = useState<BookingAlert | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("dashboard-bookings-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "bookings" },
        (payload) => {
          const row = payload.new as {
            id: string;
            booking_code: string;
            guest_name: string;
            source: string;
            status: string;
          };
          playNotificationChime();
          setAlert({
            id: row.id,
            bookingCode: row.booking_code,
            guestName: row.guest_name,
            source: row.source,
            status: row.status,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (!alert) return null;

  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 shadow-sm"
    >
      <p>
        <strong>New Booking Alert ({alert.source}):</strong> {alert.guestName}{" "}
        &middot; Code <code>{alert.bookingCode}</code> ({alert.status})
      </p>
      <button
        type="button"
        onClick={() => setAlert(null)}
        className="rounded-md bg-emerald-800 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-900"
      >
        Dismiss
      </button>
    </div>
  );
}
