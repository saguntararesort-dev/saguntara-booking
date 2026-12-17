"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BedDouble,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  Plus,
  Receipt,
  Search,
  Settings,
  Users,
  Wallet,
  X,
} from "lucide-react";
import SignOutButton from "./SignOutButton";
import SyncStatusBar from "./SyncStatusBar";
import ThemeToggle from "@/components/ThemeToggle";
import WalkInBookingForm, { type BookedBlockLite } from "./WalkInBookingForm";

export interface ShellRoomOption {
  id: string;
  name: string;
  room_number: string;
  category: "AC" | "NON_AC";
  room_category?: "Standard" | "Deluxe" | "Family" | "Cottage";
  base_rate_paise: number;
  allow_ac_switch?: boolean;
  non_ac_rate_paise?: number | null;
  base_capacity?: number;
  max_capacity?: number;
  extra_bed_allowed?: boolean;
  extra_bed_rate?: number;
}

export interface ShellQuickSearchItem {
  id: string;
  booking_code: string;
  guest_name: string;
  guest_phone: string;
  room_label: string;
  status: string;
}

interface Props {
  isOwner: boolean;
  isBeta: boolean;
  todayFormatted: string;
  userEmail: string;
  userRole: string;
  rooms: ShellRoomOption[];
  bookedBlocks: BookedBlockLite[];
  quickSearchBookings: ShellQuickSearchItem[];
  children: React.ReactNode;
}

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Operations";
  if (pathname.startsWith("/dashboard/bookings/") && pathname.endsWith("/bill")) {
    return "Guest Folio & POS Bill";
  }
  if (pathname.startsWith("/dashboard/billing")) return "Billing & POS";
  if (pathname.startsWith("/dashboard/police-register")) {
    return "Guests & Police Register";
  }
  if (pathname.startsWith("/dashboard/rooms-menu")) return "Rooms & Menu";
  if (pathname.startsWith("/dashboard/stock-waste")) return "Stock & Waste";
  if (pathname.startsWith("/dashboard/expenses")) return "Expenses & Vendors";
  if (pathname.startsWith("/dashboard/profit")) return "Profit & Analytics";
  if (pathname.startsWith("/dashboard/settings")) return "Settings & Master";
  return "Saguntara Operations";
}

export default function DashboardShell({
  isOwner,
  isBeta,
  todayFormatted,
  userEmail,
  userRole,
  rooms,
  bookedBlocks,
  quickSearchBookings,
  children,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [financeOpen, setFinanceOpen] = useState(true);
  const [bookingDrawerOpen, setBookingDrawerOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const pageTitle = getPageTitle(pathname);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setBookingDrawerOpen(false);
        setSearchFocused(false);
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const searchMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    return quickSearchBookings
      .filter(
        (b) =>
          b.guest_name.toLowerCase().includes(q) ||
          b.guest_phone.toLowerCase().includes(q) ||
          b.booking_code.toLowerCase().includes(q) ||
          b.room_label.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [globalQuery, quickSearchBookings]);

  const navLinkCls = (href: string, exact = false) => {
    const active = exact ? pathname === href : pathname.startsWith(href);
    return `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
      active
        ? "bg-[#92400E] text-white dark:bg-[#F59E0B] dark:text-[#291300]"
        : "text-[#1C1917] hover:bg-[#F5F5F4] hover:text-[#92400E] dark:text-[#F5F5F4] dark:hover:bg-[#292524] dark:hover:text-[#F59E0B]"
    }`;
  };

  const subLinkCls = (href: string) => {
    const base = href.split("?")[0];
    const active = pathname === base;
    return `block rounded-lg px-3 py-1.5 text-xs font-medium transition ${
      active
        ? "bg-[#FEF3C7] text-[#92400E] dark:bg-[#292524] dark:text-[#F59E0B]"
        : "text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917] dark:text-[#A8A29E] dark:hover:bg-[#292524] dark:hover:text-[#F5F5F4]"
    }`;
  };

  const sidebarContent = (isMobile = false) => {
    const isCompact = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3 dark:border-[#292524]">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 overflow-hidden"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#92400E] text-xs font-bold text-white dark:bg-[#F59E0B] dark:text-[#291300]">
                SD
              </span>
              {!isCompact && (
                <div className="min-w-0">
                  <span className="block truncate font-headline text-sm font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                    Saguntara Desk
                  </span>
                  <span className="block text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                    {isOwner ? "Owner Portal" : "Manager Portal"}
                  </span>
                </div>
              )}
            </Link>
            {!isMobile && (
              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
                className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#F5F5F4] dark:text-[#A8A29E] dark:hover:bg-[#292524]"
              >
                {isCompact ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* FRONT DESK */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
                Front Desk
              </p>
            )}
            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              title="Operations"
              className={navLinkCls("/dashboard", true)}
            >
              <Calendar className="h-4 w-4 shrink-0" />
              {!isCompact && <span>Operations</span>}
            </Link>
            <Link
              href="/dashboard/billing"
              onClick={() => setMobileMenuOpen(false)}
              title="Billing & POS"
              className={navLinkCls("/dashboard/billing")}
            >
              <Receipt className="h-4 w-4 shrink-0" />
              {!isCompact && <span>Billing &amp; POS</span>}
            </Link>
            <Link
              href="/dashboard/police-register"
              onClick={() => setMobileMenuOpen(false)}
              title="Guests & Police Register"
              className={navLinkCls("/dashboard/police-register")}
            >
              <Users className="h-4 w-4 shrink-0" />
              {!isCompact && <span>Guests &amp; Police Register</span>}
            </Link>
          </div>

          {/* CATALOG & STOCK */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
                Catalog &amp; Stock
              </p>
            )}
            {isCompact ? (
              <Link
                href="/dashboard/rooms-menu"
                title="Rooms & Menu"
                className={navLinkCls("/dashboard/rooms-menu")}
              >
                <BedDouble className="h-4 w-4 shrink-0" />
              </Link>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setCatalogOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-[#1C1917] transition hover:bg-[#F5F5F4] dark:text-[#F5F5F4] dark:hover:bg-[#292524]"
                >
                  <span className="flex items-center gap-3">
                    <BedDouble className="h-4 w-4 shrink-0" />
                    <span>Rooms &amp; Menu</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      catalogOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {catalogOpen && (
                  <div className="ml-6 mt-1 space-y-0.5 border-l border-[#E7E5E4] pl-3 dark:border-[#292524]">
                    <Link
                      href="/dashboard/rooms-menu?tab=ROOM"
                      onClick={() => setMobileMenuOpen(false)}
                      className={subLinkCls("/dashboard/rooms-menu?tab=ROOM")}
                    >
                      Rooms &amp; Rates
                    </Link>
                    <Link
                      href="/dashboard/rooms-menu?tab=FOOD"
                      onClick={() => setMobileMenuOpen(false)}
                      className={subLinkCls("/dashboard/rooms-menu?tab=FOOD")}
                    >
                      Food &amp; Beverages
                    </Link>
                    <Link
                      href="/dashboard/stock-waste"
                      onClick={() => setMobileMenuOpen(false)}
                      className={subLinkCls("/dashboard/stock-waste")}
                    >
                      Stock &amp; Waste
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* FINANCE (Owner-only) */}
          {isOwner && (
            <div className="space-y-1">
              {!isCompact && (
                <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
                  Finance
                </p>
              )}
              {isCompact ? (
                <Link
                  href="/dashboard/profit"
                  title="Accounts & Profit"
                  className={navLinkCls("/dashboard/profit")}
                >
                  <Wallet className="h-4 w-4 shrink-0" />
                </Link>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => setFinanceOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-[#1C1917] transition hover:bg-[#F5F5F4] dark:text-[#F5F5F4] dark:hover:bg-[#292524]"
                  >
                    <span className="flex items-center gap-3">
                      <Wallet className="h-4 w-4 shrink-0" />
                      <span>Accounts</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${
                        financeOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {financeOpen && (
                    <div className="ml-6 mt-1 space-y-0.5 border-l border-[#E7E5E4] pl-3 dark:border-[#292524]">
                      <Link
                        href="/dashboard/expenses"
                        onClick={() => setMobileMenuOpen(false)}
                        className={subLinkCls("/dashboard/expenses")}
                      >
                        Expenses &amp; Vendors
                      </Link>
                      <Link
                        href="/dashboard/profit"
                        onClick={() => setMobileMenuOpen(false)}
                        className={subLinkCls("/dashboard/profit")}
                      >
                        Profit &amp; Analytics
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pinned Bottom: Settings & Profile */}
        <div className="space-y-3 border-t border-[#E7E5E4] pt-3 dark:border-[#292524]">
          {isOwner && (
            <Link
              href="/dashboard/settings"
              onClick={() => setMobileMenuOpen(false)}
              title="Settings & Master"
              className={navLinkCls("/dashboard/settings")}
            >
              <Settings className="h-4 w-4 shrink-0" />
              {!isCompact && <span>Settings &amp; Master</span>}
            </Link>
          )}

          <div className="flex items-center justify-between gap-2 px-1">
            {!isCompact && (
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                  {userEmail}
                </span>
                <span className="block text-[10px] uppercase text-[#57534E] dark:text-[#A8A29E]">
                  {userRole}
                </span>
              </div>
            )}
            <SignOutButton />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0C0A09]">
      {isBeta && (
        <div className="bg-[#B45309] px-4 py-1 text-center text-xs font-semibold text-white print:hidden">
          BETA / STAGING ENVIRONMENT — For Testing Only
        </div>
      )}

      <div className="flex min-h-screen">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          className={`hidden shrink-0 border-r border-[#E7E5E4] bg-white p-3 transition-all duration-200 lg:block print:hidden dark:border-[#292524] dark:bg-[#1C1917] ${
            collapsed ? "w-[68px]" : "w-[240px]"
          }`}
        >
          <div className="sticky top-3 h-[calc(100vh-24px)]">
            {sidebarContent(false)}
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-black/50 lg:hidden print:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="h-full w-64 bg-white p-4 shadow-2xl dark:bg-[#1C1917]"
            >
              {sidebarContent(true)}
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky 56px Top Header Bar */}
          <header className="sticky top-0 z-30 h-14 border-b border-[#E7E5E4] bg-white/95 backdrop-blur print:hidden dark:border-[#292524] dark:bg-[#1C1917]/95">
            <div className="mx-auto flex h-full w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
              {/* Left: Mobile Menu + Dynamic Page Title + Global Search */}
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation"
                  className="rounded-lg p-1.5 text-stone-700 hover:bg-stone-100 lg:hidden dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <Menu className="h-5 w-5" />
                </button>

                <div className="flex items-center gap-2">
                  <h1 className="truncate font-headline text-base font-bold text-[#1C1917] sm:text-lg dark:text-[#F5F5F4]">
                    {pageTitle}
                  </h1>
                  <span className="hidden rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#065F46] sm:inline-block">
                    {todayFormatted}
                  </span>
                </div>

                {/* Global Search (Ctrl+K) */}
                <div className="relative hidden max-w-xs flex-1 md:block">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={globalQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => setGlobalQuery(e.target.value)}
                    placeholder="Search guest, phone, room, or bill... (Ctrl+K)"
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 py-1.5 pl-8 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#92400E] focus:bg-white focus:outline-none dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4]"
                  />
                  {searchFocused && searchMatches.length > 0 && (
                    <div className="absolute left-0 right-0 top-10 z-50 rounded-xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-[#292524] dark:bg-[#1C1917]">
                      {searchMatches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setGlobalQuery("");
                            router.push(`/dashboard/bookings/${m.id}/bill`);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-stone-100 dark:hover:bg-[#292524]"
                        >
                          <div>
                            <div className="font-semibold text-stone-900 dark:text-[#F5F5F4]">
                              {m.guest_name} ({m.booking_code})
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {m.room_label} &middot; {m.guest_phone}
                            </div>
                          </div>
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            POS
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: + New Booking, Quick POS Bill, Sync & Theme */}
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBookingDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#92400E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B45309] dark:bg-[#F59E0B] dark:text-[#291300]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Booking</span>
                </button>
                <Link
                  href="/dashboard/billing"
                  className="hidden items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 sm:inline-flex dark:border-[#292524] dark:bg-[#141210] dark:text-[#F5F5F4] dark:hover:bg-[#292524]"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Quick POS Bill</span>
                </Link>
                <SyncStatusBar iconOnly />
                <ThemeToggle iconOnly />
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6">
            {children}
          </main>
        </div>
      </div>

      {/* Global + New Booking Centered Modal Dialog */}
      {bookingDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:hidden"
          onClick={() => setBookingDrawerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add New Booking"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-y-auto rounded-2xl border border-[#E7E5E4] bg-white p-6 shadow-2xl dark:border-[#292524] dark:bg-[#1C1917]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E7E5E4] pb-3 dark:border-[#292524]">
              <div>
                <h2 className="font-headline text-lg font-bold text-[#1C1917] dark:text-[#F5F5F4]">
                  Add New Booking
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                  2-step quick reservation: Guest &amp; Dates &rarr; Available Rooms &amp; Payment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingDrawerOpen(false)}
                aria-label="Close booking modal"
                className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100 dark:border-[#292524] dark:text-[#A8A29E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <WalkInBookingForm
              rooms={rooms}
              bookedBlocks={bookedBlocks}
              compactDrawer
            />
          </div>
        </div>
      )}
    </div>
  );
}
