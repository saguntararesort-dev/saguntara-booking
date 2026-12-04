import { redirect } from "next/navigation";
import LoginForm from "@/components/public/LoginForm";
import { canAccessDashboard, getCurrentUserWithRole } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

export default async function OwnerPortalPage() {
  const session = await getCurrentUserWithRole();
  if (session && canAccessDashboard(session.role)) {
    redirect("/dashboard");
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-widest text-amber-800">
        Saguntara Management Portal
      </p>
      <h1 className="mt-1 text-2xl font-bold text-stone-900">
        Owner &amp; Manager Sign In
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        Dedicated management interface for rooms, Malvani food services,
        walk-in bookings, billing, police register, and profit reports.
      </p>
      <LoginForm redirectTo="/dashboard" />
    </main>
  );
}
