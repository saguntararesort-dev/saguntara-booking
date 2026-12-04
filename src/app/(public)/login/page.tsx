import LoginForm from "@/components/public/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const params = await searchParams;
  const redirectTo =
    params.redirect && params.redirect.startsWith("/dashboard")
      ? params.redirect
      : "/dashboard";

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-bold text-stone-900">
        Owner &amp; Manager Login
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        Sign in with your Supabase staff account to manage rooms, Malvani food
        services, bookings, billing, and reports.
      </p>
      <LoginForm redirectTo={redirectTo} />
    </main>
  );
}
