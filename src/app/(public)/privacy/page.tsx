export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-12">
      <h1 className="text-3xl font-bold text-stone-900">Privacy Policy</h1>
      <p className="text-sm text-stone-700">
        Saguntara Homestay collects guest name, contact number, email address,
        and statutory KYC details solely to manage room reservations, Malvani
        meal preferences, payment verification via Razorpay, and mandatory local
        police guest registration.
      </p>
      <p className="text-sm text-stone-700">
        We never store raw card or UPI credentials on our servers. All
        payments are processed securely through Razorpay. Database access is
        protected by PostgreSQL Row-Level Security (RLS).
      </p>
    </main>
  );
}
