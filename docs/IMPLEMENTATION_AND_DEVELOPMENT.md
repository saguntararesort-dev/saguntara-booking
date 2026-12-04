# Project Implementation, Setup & Feature Development

## 1. Completed Implementation Batches
- **Batch 0:** Workspace rules & architecture contract (`AGENTS.md`).
- **Batch 1:** Next.js 15 App Router scaffold, `@supabase/ssr` helpers, `/dashboard/*` auth middleware, security headers (`next.config.ts`), `.env.example`.
- **Batch 2:** Supabase PostgreSQL schema (`0001_initial_schema.sql`), `btree_gist` double-booking exclusion, RLS on all 9 tables, `src/types/database.ts`.
- **Batch 3:** Customer booking engine, server-side 50% Razorpay advance, HMAC-SHA256 webhook, 15h/24h Malvani food rules, OTP guest portal (`/my-bookings`), Razorpay KYC pages.
- **Batch 4:** Owner & Manager Dashboard (`/dashboard`), Walk-In/Phone booking, Realtime chime alert, itemized billing, Police Register CSV/PDF, owner-only Expenses & Profit charts.
- **Batch 5:** Vitest security/RBAC/webhook unit tests, concurrent booking integration test, Playwright E2E tests (390px & 1280px).
- **Batch 6:** Multi-stage Node 22 Alpine `Dockerfile`, `docker-compose.yml`, GitHub Actions CI/CD + `supabase db push` + 3-day `supabase-keepalive.yml`.
- **Post-Batch Enhancements:** Separate `/owner` portal with secure first-owner bootstrap & invite-code signup (`POST /api/auth/staff-signup`), `/dashboard/settings` console, and `NEXT_PUBLIC_APP_ENV=beta` banner.

---

## 2. Local Environment Setup
1. Copy `.env.example` to `.env.local` (never commit `.env.local`).
2. Populate Supabase & Razorpay credentials.
3. Install & run:
   ```bash
   npm install
   npm run dev
   ```

---

## 3. Feature Development Workflow (Beta → Production)
1. Branch off `develop`: `git checkout -b feat/<feature-name>`.
2. Implement changes with Zod validation and unit/E2E tests.
3. Run full local gate: `npm run typecheck && npm run lint && npm test && npm run build`.
4. Merge into `develop` and push → verify on **Beta** (`NEXT_PUBLIC_APP_ENV=beta`).
5. Merge `develop` into `main` and push → GitHub Actions runs CI + `supabase db push` and Vercel deploys **Production**.
