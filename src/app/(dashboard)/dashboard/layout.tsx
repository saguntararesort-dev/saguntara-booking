import Link from "next/link";
import { redirect } from "next/navigation";
import {
  canAccessDashboard,
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { formatDateDDMMYYYY } from "@/lib/date";
import RealtimeBookingAlert from "@/components/dashboard/RealtimeBookingAlert";
import SignOutButton from "@/components/dashboard/SignOutButton";
import SyncStatusBar from "@/components/dashboard/SyncStatusBar";
import ThemeToggle from "@/components/ThemeToggle";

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
  const isBeta = process.env.NEXT_PUBLIC_APP_ENV === "beta";
  const todayFormatted = formatDateDDMMYYYY(
    new Date().toISOString().slice(0, 10)
  );

  const navItems = [
    { href: "/dashboard", label: "Operations & Calendar" },
    { href: "/dashboard/stock-waste", label: "Stock & Waste" },
    { href: "/dashboard/police-register", label: "Police Register" },
    ...(isOwner
      ? [
          { href: "/dashboard/expenses", label: "Expenses & Vendors" },
          { href: "/dashboard/profit", label: "Profit & Analytics" },
          { href: "/dashboard/settings", label: "Settings & Master" },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0C0A09]">
      {isBeta && (
        <div className="bg-[#B45309] px-4 py-1 text-center text-xs font-semibold text-white print:hidden">
          BETA / STAGING ENVIRONMENT — For Testing Only
        </div>
      )}

      <div className="flex min-h-screen">
        {/* Persistent Desktop Sidebar Shell */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#E7E5E4] bg-white p-5 lg:flex print:hidden dark:border-[#292524] dark:bg-[#1C1917]">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3 border-b border-[#E7E5E4] pb-4 dark:border-[#292524]">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#92400E] text-sm font-bold text-white dark:bg-[#F59E0B] dark:text-[#291300]">
                SD
              </span>
              <div>
                <span className="block font-headline text-base font-bold leading-tight text-[#1C1917] dark:text-[#F5F5F4]">
                  Saguntara Desk
                </span>
                <span className="block text-xs text-[#57534E] dark:text-[#A8A29E]">
                  {isOwner ? "Owner Portal" : "Manager Portal"}
                </span>
              </div>
            </div>

            <nav aria-label="Owner navigation" className="flex flex-col gap-1.5">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1C1917] transition hover:bg-[#F5F5F4] hover:text-[#92400E] dark:text-[#F5F5F4] dark:hover:bg-[#292524] dark:hover:text-[#F59E0B]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#E7E5E4] pt-4 dark:border-[#292524]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="block text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                  {session.email ?? "Staff"}
                </span>
                <span className="block text-[11px] uppercase text-[#57534E] dark:text-[#A8A29E]">
                  {session.role}
                </span>
              </div>
              <SignOutButton />
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-[#E7E5E4] bg-white px-4 py-3 sm:px-8 print:hidden dark:border-[#292524] dark:bg-[#1C1917]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="font-headline text-xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                  Saguntara Operations
                </span>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#065F46]">
                  {todayFormatted}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SyncStatusBar />
                <ThemeToggle />
                <div className="lg:hidden">
                  <SignOutButton />
                </div>
              </div>
            </div>

            {/* Mobile Nav */}
            <nav
              aria-label="Mobile dashboard navigation"
              className="mt-3 flex flex-wrap gap-2 lg:hidden"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg bg-[#F5F5F4] px-2.5 py-1 text-xs font-semibold text-[#1C1917] dark:bg-[#292524] dark:text-[#F5F5F4]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8">
            <RealtimeBookingAlert />
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
