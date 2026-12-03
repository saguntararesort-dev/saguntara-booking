export default function CancellationPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-12">
      <h1 className="text-3xl font-bold text-stone-900">
        Cancellation &amp; Refund Policy
      </h1>
      <ul className="list-disc space-y-2 pl-5 text-sm text-stone-700">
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
          <strong>3–6 days before check-in:</strong> 50% of the advance amount is
          refundable, or 100% credit toward a rescheduled stay within 60 days.
        </li>
        <li>
          <strong>Less than 72 hours / No-show:</strong> The advance payment is
          non-refundable.
        </li>
      </ul>
    </main>
  );
}
