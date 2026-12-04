# Testing & Quality Assurance (QA)

## 1. Automated Test Suites
| Suite | Tool | Location | Coverage |
| :--- | :--- | :--- | :--- |
| **Unit Tests** | Vitest | `tests/unit/*.test.ts` | Pricing & 50% advance, 15h/24h Malvani food rules, HMAC-SHA256 `timingSafeEqual`, Zod XSS/SQLi rejection, `400` webhook signature rejection, `401`/`403` RBAC enforcement, staff-signup bootstrap & `403` guard. |
| **Integration Test** | Vitest | `tests/integration/concurrent-booking.test.ts` | Concurrent `POST /api/bookings/create-order` race condition on overlapping room/dates. |
| **E2E Tests** | Playwright | `tests/e2e/booking-flow.spec.ts` | Guest room search-to-checkout flow, `/dashboard` auth redirect, and Razorpay KYC pages on **Mobile (`390×844`)** and **Desktop (`1280×720`)**. |

---

## 2. Running All QA Checks
```bash
npm run typecheck   # Must exit 0
npm run lint        # Must report 0 warnings and 0 errors
npm test            # All 8 test files (22 tests) must pass
npm run test:e2e    # Playwright mobile + desktop tests must pass
npm run build       # Production standalone build must succeed
```

Per [AGENTS.md](../AGENTS.md), no assertions may be skipped or relaxed, and no branch should be merged to `main` until all gates pass.
