import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isBeta = process.env.NEXT_PUBLIC_APP_ENV === "beta";

  return (
    <div className="flex min-h-screen flex-col">
      {isBeta && (
        <div className="bg-amber-600 px-4 py-1 text-center text-xs font-semibold text-white">
          BETA / STAGING ENVIRONMENT — For Testing Only
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-amber-900 dark:text-amber-400"
          >
            Saguntara Homestay
          </Link>
          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-4 text-sm font-medium text-stone-700 dark:text-stone-200"
          >
            <Link href="/#rooms" className="hover:text-amber-800 dark:hover:text-amber-400">
              Rooms
            </Link>
            <Link href="/#malvani-menu" className="hover:text-amber-800 dark:hover:text-amber-400">
              Malvani Menu
            </Link>
            <Link href="/my-bookings" className="hover:text-amber-800 dark:hover:text-amber-400">
              My Bookings
            </Link>
            <Link href="/contact" className="hover:text-amber-800 dark:hover:text-amber-400">
              Contact
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-stone-200 bg-stone-100 py-8 text-sm text-stone-600">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {new Date().getFullYear()} Saguntara Homestay, Konkan. All
            rights reserved.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/contact" className="hover:text-stone-900">
              Contact Us
            </Link>
            <Link href="/cancellation-policy" className="hover:text-stone-900">
              Cancellation &amp; Refund Policy
            </Link>
            <Link href="/terms" className="hover:text-stone-900">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy" className="hover:text-stone-900">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
