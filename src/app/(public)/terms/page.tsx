export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-12">
      <h1 className="text-3xl font-bold text-stone-900">
        Terms &amp; Conditions
      </h1>
      <ul className="list-disc space-y-2 pl-5 text-sm text-stone-700">
        <li>
          All guests must present valid government-issued photo ID (Aadhaar,
          Passport, Driving License, or Voter ID) at check-in for mandatory
          local police register compliance.
        </li>
        <li>
          Online reservations hold a 15-minute soft lock while completing
          Razorpay advance payment. Unpaid locks expire automatically.
        </li>
        <li>
          Malvani home-cooked meals require at least 15 hours notice for
          standard menu items and 24 hours notice for custom requests.
        </li>
        <li>
          Quiet hours are observed after 10:30 PM to respect fellow guests and
          the local village community.
        </li>
      </ul>
    </main>
  );
}
