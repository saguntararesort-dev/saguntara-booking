# AGENTS.md — Homestay Booking & Management Web Application

## 1. Tech Stack & Deployment
- **Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS (mobile-first, responsive for mobile 390px and desktop 1280px+)
- **Database & Auth:** Supabase PostgreSQL (`@supabase/ssr` for cookie-based SSR auth, RLS, Realtime)
- **Validation:** Zod
- **Payments:** Razorpay (50% advance order creation + HMAC-SHA256 webhook verification)
- **Testing:** Vitest (unit & integration), Playwright (end-to-end)
- **Infrastructure & CI/CD:** Docker (multi-stage Node 22 Alpine), GitHub Actions, Vercel + Supabase

---

## 2. Non-Negotiable Security & Architecture Rules
1. **Zero SQL Injection:** Never use raw SQL string concatenation. Use Supabase parameterized queries or typed PostgreSQL RPC functions only.
2. **Strict Input Validation:** Validate every API route, Route Handler, and Server Action with explicit Zod schemas. Reject malformed or unexpected payloads with `400 Bad Request`.
3. **Zero Client Trust:** Never trust client-supplied prices, discounts, totals, or role claims. Always calculate room rates, seasonal overrides, food totals, and the 50% advance amount on the server.
4. **Mandatory Row-Level Security (RLS):** Enable RLS on every Supabase table with strict role-scoped policies for `guest`, `manager`, and `owner`. Only `owner` may access `expenses` and profit totals.
5. **No Hardcoded Secrets:** Store all credentials and API keys in environment variables only. Document required keys in `.env.example` without real values.
6. **Webhook & Signature Integrity:** Verify Razorpay webhook signatures (`x-razorpay-signature`) using HMAC-SHA256 and `crypto.timingSafeEqual` over the raw request body.

---

## 3. Repository Folder Structure
```text
├── src/
│   ├── app/
│   │   ├── (public)/          # Public booking pages, room search, Malvani menu, OTP guest portal, KYC pages
│   │   ├── (dashboard)/       # Protected owner/manager dashboard (/dashboard/*)
│   │   └── api/               # Route handlers (bookings, webhooks, food-orders, etc.)
│   ├── lib/
│   │   ├── supabase/          # @supabase/ssr helpers (client.ts, server.ts, middleware.ts)
│   │   └── validations/       # Shared Zod schemas for APIs, forms, and env
│   ├── services/              # Server-side business logic (pricing, availability, Razorpay, notifications)
│   └── types/                 # Generated/typed TypeScript interfaces (e.g., database.ts)
├── supabase/
│   └── migrations/            # PostgreSQL migrations, btree_gist constraints, RLS policies
├── tests/
│   ├── unit/                  # Vitest unit tests (pricing, food rules, Zod, HMAC, RBAC)
│   ├── integration/           # Concurrency & DB integration tests
│   └── e2e/                   # Playwright responsive E2E tests (mobile & desktop)
├── .github/workflows/         # CI/CD and Supabase keep-alive workflows
├── .env.example               # Documented environment variables
└── next.config.ts             # Next.js config & HTTP security headers
```

---

## 4. Mandatory Verification Rule
- **Batch Gate:** Never jump ahead to the next batch or merge a change until the current batch passes all applicable verification commands (`npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`, `npm run build`).
- **No Skipped Assertions:** All tests must pass without skipped or relaxed assertions.
