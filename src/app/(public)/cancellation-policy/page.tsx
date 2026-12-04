import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CancellationPolicyPage() {
  let customPolicy: string | null = null;
  let bookingPolicy: string | null = null;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    try {
      const client = createServiceClient();
      const { data } = await client
        .from("homestays")
        .select("cancellation_policy, booking_policy")
        .limit(1)
        .maybeSingle();
      customPolicy = data?.cancellation_policy ?? null;
      bookingPolicy = data?.booking_policy ?? null;
    } catch {
      // Fallback to default static policy text
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-12">
      <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-100">
        Cancellation &amp; Refund Policy
      </h1>
      {bookingPolicy && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
          <h2 className="mb-1 font-semibold text-stone-900 dark:text-stone-100">
            Booking Policy
          </h2>
          <p>{bookingPolicy}</p>
        </div>
      )}
      {customPolicy ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
          <p>{customPolicy}</p>
        </div>
      ) : (
        <ul className="list-disc space-y-2 pl-5 text-sm text-stone-700 dark:text-stone-300">
          <li>
            A <strong>50% advance payment</strong> via Razorpay is required to
            confirm your reservation. The remaining 50% plus any Malvani food
            charges are payable at check-in/check-out.
          </li>
          <li>
            <strong>7+ days before check-in:</strong> Full refund of the 50%
            advance (processed within 5–7 business days to the original payment
            method).
          </li>
          <li>
            <strong>3–6 days before check-in:</strong> 50% of the advance
            amount is refundable, or 100% credit toward a rescheduled stay
            within 60 days.
          </li>
          <li>
            <strong>Less than 72 hours / No-show:</strong> The advance payment
            is non-refundable.
          </li>
        </ul>
      )}
    </main>
  );
}
