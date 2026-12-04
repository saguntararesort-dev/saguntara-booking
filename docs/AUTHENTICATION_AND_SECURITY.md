# Authentication & Security

## 1. Cookie-Based SSR Auth & Middleware
- Uses `@supabase/ssr` (`src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`).
- `src/middleware.ts` protects all `/dashboard/*` routes:
  - Unauthenticated users → redirected to `/login?redirect=...`.
  - `guest` users → redirected to `/my-bookings`.
  - `manager` users → blocked from `/dashboard/expenses`, `/dashboard/profit`, and `/dashboard/settings`.

## 2. Role-Based Access Control (RBAC)
- Every dashboard API route calls `authorizeApiRole(["owner"])` or `authorizeApiRole(["owner", "manager"])` (`src/lib/auth/rbac.ts`).
- Server Components also verify `canAccessOwnerFinance(session.role)` before rendering owner pages.
- PostgreSQL RLS enforces the same boundaries at the database layer (`expenses` and `get_owner_profit_summary` are `owner`-only).

## 3. Secure Staff Signup (`POST /api/auth/staff-signup`)
- All Supabase Auth signups default to `guest` via `handle_new_user()` trigger.
- `POST /api/auth/staff-signup` permits **only the very first owner** when `ownerCount === 0` in `profiles`.
- After the first owner exists, unauthenticated signups return `403 Forbidden` unless `STAFF_SIGNUP_INVITE_CODE` is configured and matched using `crypto.timingSafeEqual`.

## 4. Input, Payment & Transport Security
- **Zod Validation:** Rejects XSS (`<script>`, `<>`) and SQLi characters (`;`, `` ` ``, `$`, `\`) with `400 Bad Request`.
- **Zero Client Trust:** Prices, seasonal overrides, 50% advance, and food totals are always computed on the server.
- **Webhook Integrity:** `POST /api/webhooks/razorpay` verifies `x-razorpay-signature` with HMAC-SHA256 and `crypto.timingSafeEqual`.
- **HTTP Security Headers (`next.config.ts`):** CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`.
