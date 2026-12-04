# Integrations & MCP Connections

## 1. External Service Integrations
- **Supabase (`hkgnvuiwhlxogulrvwmm.supabase.co`):**
  - PostgreSQL database, Auth (`signInWithPassword` for staff, `signInWithOtp` for guests), and Realtime (`postgres_changes` on `bookings`).
  - Keep-alive cron every 3 days via `.github/workflows/supabase-keepalive.yml`.
- **Razorpay:**
  - Server-side 50% advance order creation (`src/services/razorpay.ts`).
  - Webhook listener at `/api/webhooks/razorpay` for `payment.captured` and `order.paid`.
- **WhatsApp Notifications (`src/services/notifications.ts`):**
  - Builds localized Marathi (`mr`), Hindi (`hi`), and English (`en`) confirmation payloads (ready to forward to `WHATSAPP_WEBHOOK_URL`).
- **GitHub Actions & Vercel:**
  - `.github/workflows/ci-cd.yml` runs audit, lint, typecheck, Vitest, Next.js build, Docker build, and `supabase db push --remote --yes` on `main`.
  - Vercel deploys `main` (Production) and `develop` (Beta/Preview).

---

## 2. IDE / Agent MCP Connections
- Project tooling is configured to work with Antigravity / MCP servers without embedding credentials in the repo:
  - Keep `.env.local` and GitHub/Vercel secrets out of version control (`.gitignore` excludes `.env*`).
  - When connecting database/notebook/deployment MCPs or CLIs (`gh`, `vercel`, `supabase`), authenticate via their respective OAuth/CLI sessions (`gh auth login`, `vercel login`, `supabase login`) rather than hardcoding tokens.
