import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isBeta = process.env.NEXT_PUBLIC_APP_ENV === "beta";

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9] dark:bg-[#0C0A09]">
      {isBeta && (
        <div className="bg-[#B45309] px-4 py-1 text-center text-xs font-semibold text-white">
          BETA / STAGING ENVIRONMENT — For Testing Only
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-white/95 backdrop-blur dark:border-[#292524] dark:bg-[#1C1917]/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#92400E] text-sm font-bold text-white dark:bg-[#F59E0B] dark:text-[#291300]">
              SH
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-lg font-bold leading-none text-[#1C1917] dark:text-[#F5F5F4]">
                Saguntara Homestay
              </span>
              <span className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                Tarkarli &middot; Malvan Coast
              </span>
            </div>
          </Link>
          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-4 text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]"
          >
            <Link
              href="/#rooms"
              className="hover:text-[#92400E] dark:hover:text-[#F59E0B]"
            >
              Rooms
            </Link>
            <Link
              href="/#malvani-menu"
              className="hover:text-[#92400E] dark:hover:text-[#F59E0B]"
            >
              Malvani Menu
            </Link>
            <Link
              href="/tour"
              className="hover:text-[#92400E] dark:hover:text-[#F59E0B]"
            >
              Tour &amp; Rules
            </Link>
            <Link
              href="/my-bookings"
              className="hover:text-[#92400E] dark:hover:text-[#F59E0B]"
            >
              My Bookings
            </Link>
            <Link
              href="/contact"
              className="hover:text-[#92400E] dark:hover:text-[#F59E0B]"
            >
              Contact
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-[#E7E5E4] bg-[#F5F5F4] py-8 text-sm text-[#57534E] dark:border-[#292524] dark:bg-[#1C1917] dark:text-[#A8A29E]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            &copy; {new Date().getFullYear()} Saguntara Homestay, Konkan. All
            rights reserved.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/tour" className="hover:text-[#1C1917] dark:hover:text-[#F5F5F4]">
              Visual Tour &amp; Rules
            </Link>
            <Link href="/contact" className="hover:text-[#1C1917] dark:hover:text-[#F5F5F4]">
              Contact Us
            </Link>
            <Link
              href="/cancellation-policy"
              className="hover:text-[#1C1917] dark:hover:text-[#F5F5F4]"
            >
              Cancellation &amp; Refund Policy
            </Link>
            <Link href="/terms" className="hover:text-[#1C1917] dark:hover:text-[#F5F5F4]">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy" className="hover:text-[#1C1917] dark:hover:text-[#F5F5F4]">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
