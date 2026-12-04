# ARCHITECTURE.md — System Architecture & Dataflow

## 1. High-Level Architecture
```text
Browser (Mobile 390px / Desktop 1280px)
  │
  ├──► Next.js Edge/SSR Middleware (src/middleware.ts → src/lib/supabase/middleware.ts)
  │      └─ Refreshes @supabase/ssr cookies; enforces auth & role checks on /dashboard/*
  │
  ├──► App Router Pages
  │      ├─ src/app/(public)/*       (Customer booking, OTP portal, KYC, /owner portal)
  │      └─ src/app/(dashboard)/*    (Protected Owner/Manager console)
  │
  ├──► API Route Handlers (src/app/api/*)
  │      └─ Zod validation → Pure Services (src/services/*) → Supabase PostgreSQL / Razorpay
  │
  └──► Supabase PostgreSQL + Auth + Realtime
         ├─ btree_gist EXCLUDE USING gist (zero double-booking)
         ├─ Row-Level Security (RLS) on all 9 tables
         └─ postgres_changes Realtime subscription for live dashboard chimes
```

---

## 2. Core Layer Responsibilities
- **Validation Layer (`src/lib/validations/`):** Explicit Zod schemas rejecting malformed inputs, XSS tags, and SQLi characters with `400 Bad Request`.
- **Business Logic Services (`src/services/`):**
  - `pricing.ts`: Server-side nightly rate, seasonal override, extra-adult, and 50% advance calculation in integer **paise**.
  - `food-rules.ts`: Enforces 15-hour (standard) and 24-hour (custom) Malvani meal lead times.
  - `razorpay.ts`: Order creation and constant-time HMAC-SHA256 (`crypto.timingSafeEqual`) webhook verification.
  - `billing.ts`: Itemized `Room + Food - Discount - 50% Advance` calculation and CSV formula-injection escaping.
  - `notifications.ts`: Multilingual (Marathi, Hindi, English) WhatsApp confirmation payload builder.
- **RBAC Layer (`src/lib/auth/rbac.ts`):** Server-side `authorizeApiRole()` and `canAccessOwnerFinance()` helpers.
