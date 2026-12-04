# Saguntara Homestay — Booking & Management Platform

Production-grade, mobile-and-desktop responsive **Homestay Booking & Management Web Application** built with **Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Supabase PostgreSQL (`@supabase/ssr`), Zod, Razorpay, Vitest, Playwright, Docker, and GitHub Actions** for deployment on **Vercel + Supabase**.

---

## Key Features
- **Separated Customer & Owner Interfaces:**
  - **Customer Site (`/`):** Room search (dates, occupancy, AC/Non-AC), server-calculated 50% Razorpay advance with 15-minute soft lock, multilingual Malvani menu (15h/24h rules), OTP Guest Portal (`/my-bookings`), and Razorpay KYC pages (`/contact`, `/cancellation-policy`, `/terms`, `/privacy`).
  - **Owner & Manager Portal (`/owner` → `/dashboard`):** Dedicated staff login & first-owner bootstrap signup, Walk-In & Phone booking, Supabase Realtime booking alert chime, itemized Room + Malvani Food billing, 1-click Police Guest Register (CSV/PDF), owner-only Expenses & Profit charts, and Rooms/Menu/Homestay Settings (`/dashboard/settings`).
- **Database-Level Double-Booking Prevention:** PostgreSQL `EXCLUDE USING gist` constraint (`btree_gist`) on `bookings(room_id, daterange(check_in_date, check_out_date, '[)'))`.

---

## Documentation Index
- [AGENTS.md](./AGENTS.md) — Engineering & non-negotiable security rules
- [PRD.md](./PRD.md) — Product Requirements Document
- [DESIGN.md](./DESIGN.md) — UI/UX & Responsive Design System
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System Design, Dataflow & Algorithms
- [DATABASE.md](./DATABASE.md) — PostgreSQL Schema, `btree_gist` Lock & RLS
- [API.md](./API.md) — API Route Handlers & Zod Schemas
- [docs/IMPLEMENTATION_AND_DEVELOPMENT.md](./docs/IMPLEMENTATION_AND_DEVELOPMENT.md) — Setup, Batches 0–6 & Feature Workflow
- [docs/AUTHENTICATION_AND_SECURITY.md](./docs/AUTHENTICATION_AND_SECURITY.md) — Auth, RBAC, Security Headers & Secrets
- [docs/INTEGRATIONS_AND_MCP.md](./docs/INTEGRATIONS_AND_MCP.md) — Supabase, Razorpay, Vercel, GitHub Actions & MCP
- [docs/TESTING_AND_QA.md](./docs/TESTING_AND_QA.md) — Vitest, Playwright & QA Gates
- [docs/DEBUGGING.md](./docs/DEBUGGING.md) — Troubleshooting & Runbook

---

## Quick Start (Local)
```bash
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and Razorpay keys
npm install
npm run dev
```

## Verification Commands
```bash
npm run typecheck   # tsc --noEmit
npm run lint        # next lint
npm test            # Vitest unit & integration suite
npm run test:e2e    # Playwright E2E (390px mobile & 1280px desktop)
npm run build       # Production standalone Next.js build
```

## Branching & Deployment
- **`develop`** → Beta / Staging (`NEXT_PUBLIC_APP_ENV=beta`)
- **`main`** → Production (`saguntara-booking.vercel.app`) + automated `supabase db push` via GitHub Actions
