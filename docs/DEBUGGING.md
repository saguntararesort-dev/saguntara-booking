# Debugging & Troubleshooting Runbook

## 1. `GET /api/rooms/search` returns `{"rooms":[]}` on Vercel
- **Cause:** Supabase `rooms` table is empty or `is_active = false`.
- **Fix:** Sign in at `/owner` → **Rooms & Settings** (`/dashboard/settings`) → save Homestay Profile and add AC/Non-AC rooms.

## 2. GitHub Actions `supabase db push` fails in CI
- **Missing secrets:** Ensure `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, and `SUPABASE_DB_PASSWORD` are set under **GitHub → Settings → Secrets and variables → Actions**.
- **Non-interactive CLI flags:** `.github/workflows/ci-cd.yml` must pass `--remote --yes --password "$SUPABASE_DB_PASSWORD"` to `supabase db push`.

## 3. `next build` fails prerendering `/dashboard/*`
- **Cause:** Dashboard pages read request cookies via `createClient()` and cannot be statically prerendered.
- **Fix:** `export const dynamic = "force-dynamic";` is set in `src/app/(dashboard)/dashboard/layout.tsx` and `src/app/(public)/page.tsx`.

## 4. Supabase `createClient()` TypeScript `never` inference error
- **Cause:** `@supabase/ssr` v0.6.1 + `@supabase/supabase-js` v2.100+ type mismatch on `GenericSchema`.
- **Fix:** `src/lib/supabase/server.ts` and `src/lib/supabase/client.ts` explicitly type the returned client as `SupabaseClient<Database>`.

## 5. Playwright E2E fails with missing browser binary
- **Fix:** Run `npx playwright install chromium` once, then `npm run test:e2e`.
