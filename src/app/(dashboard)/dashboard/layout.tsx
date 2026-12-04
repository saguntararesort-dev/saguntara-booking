import Link from "next/link";
import { redirect } from "next/navigation";
import {
  canAccessDashboard,
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import RealtimeBookingAlert from "@/components/dashboard/RealtimeBookingAlert";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentUserWithRole();

  if (!session) {
    redirect("/login?redirect=/dashboard");
  }

  if (!canAccessDashboard(session.role)) {
    redirect("/my-bookings");
  }

  const isOwner = canAccessOwnerFinance(session.role);

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="text-lg font-bold text-amber-900"
            >
              Saguntara Staff
            </Link>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-amber-900">
              {session.role}
            </span>
          </div>

          <nav
            aria-label="Dashboard navigation"
            className="flex flex-wrap items-center gap-4 text-sm font-medium text-stone-700"
          >
            <Link href="/dashboard" className="hover:text-amber-800">
              Bookings &amp; Walk-In
            </Link>
            <Link href="/dashboard/billing" className="hover:text-amber-800">
              Billing
            </Link>
            <Link
              href="/dashboard/police-register"
              className="hover:text-amber-800"
            >
              Police Register
            </Link>
            {isOwner && (
              <>
                <Link
                  href="/dashboard/expenses"
                  className="hover:text-amber-800"
                >
                  Expenses
                </Link>
                <Link href="/dashboard/profit" className="hover:text-amber-800">
                  Profit &amp; Charts
                </Link>
                <Link
                  href="/dashboard/settings"
                  className="hover:text-amber-800"
                >
                  Rooms &amp; Settings
                </Link>
              </>
            )}
            <Link href="/" className="text-xs text-stone-500 hover:text-stone-900">
              Public Site
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <RealtimeBookingAlert />
        {children}
      </main>
    </div>
  );
}
