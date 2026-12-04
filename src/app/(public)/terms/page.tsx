import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  let customTerms: string | null = null;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    try {
      const client = createServiceClient();
      const { data } = await client
        .from("homestays")
        .select("terms_text")
        .limit(1)
        .maybeSingle();
      customTerms = data?.terms_text ?? null;
    } catch {
      // Fallback to default static terms
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-12">
      <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-100">
        Terms &amp; Conditions
      </h1>
      {customTerms ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
          <p>{customTerms}</p>
        </div>
      ) : (
        <ul className="list-disc space-y-2 pl-5 text-sm text-stone-700 dark:text-stone-300">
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
      )}
    </main>
  );
}
