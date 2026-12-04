# DESIGN.md — UI/UX & Responsive Design System

## 1. Design Principles
- **Mobile-First & Responsive:** Designed and verified at **390×844 (Mobile)** and **1280×720+ (Desktop)** using Tailwind CSS v4 responsive grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-*`).
- **Warm Konkan Coastal Palette:**
  - Primary Accent: `amber-800` / `amber-900` (terracotta/Konkan warmth)
  - Background: `stone-50` with `white` elevated cards (`rounded-2xl`, `border-stone-200`, `shadow-sm`)
  - Status Badges: `sky-100/sky-800` (AC), `emerald-100/emerald-800` (Non-AC / Active / Profit), `red-50/red-700` (Errors / Expenses)
- **Strict Portal Separation:**
  - **Customer Interface (`(public)/layout.tsx`):** Contains only customer navigation (`Rooms`, `Malvani Menu`, `My Bookings`, `Contact`) and footer KYC links—no staff login links exposed.
  - **Owner & Manager Interface (`/owner` & `(dashboard)/dashboard/layout.tsx`):** Dedicated login/signup portal and staff workspace with role-aware navigation and `Sign Out`.
- **Environment Clarity:** When `NEXT_PUBLIC_APP_ENV=beta`, a top `amber-600` banner (`BETA / STAGING ENVIRONMENT — For Testing Only`) is rendered across both interfaces.

---

## 2. Print & Export Ergonomics
- `/dashboard/police-register` hides navigation and action buttons during printing (`print:hidden`) so `window.print()` produces a clean Police Station Guest Register PDF.
