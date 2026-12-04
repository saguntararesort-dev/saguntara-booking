# PRD.md — Product Requirements Document

## 1. Product Vision
Saguntara Homestay is a coastal Konkan homestay booking and operations platform enabling guests to search AC/Non-AC rooms, pay a 50% advance online via Razorpay, pre-order authentic Malvani meals, and enabling homestay staff/owners to manage walk-in bookings, billing, police KYC registers, and financial profit reports.

---

## 2. User Personas & Access Scopes
| Persona | Entry Point | Capabilities |
| :--- | :--- | :--- |
| **Guest** | `/`, `/my-bookings` | Search rooms, book with 50% Razorpay advance, OTP login, pre-order Malvani meals (15h/24h rules), view KYC/policy pages. |
| **Manager** | `/owner` → `/dashboard` | Create Walk-In/Phone bookings, receive Realtime booking alerts, manage itemized checkout billing, export Police Guest Register (CSV/PDF). Blocked from Expenses, Profit, and Settings. |
| **Owner** | `/owner` → `/dashboard` | All Manager capabilities plus owner-only Expenses Ledger (`/dashboard/expenses`), Date-range Revenue/Expense/Net Profit charts (`/dashboard/profit`), and Homestay/Rooms/Menu/Staff setup (`/dashboard/settings`). |

---

## 3. Core Functional Requirements
1. **Room Search & Dynamic Pricing:**
   - Filter by check-in/check-out dates, adults, children, and room category (`AC` | `NON_AC`).
   - Apply seasonal pricing overrides (`seasonal_pricing`) and extra-adult charges on the server in integer paise.
2. **50% Advance & 15-Minute Soft Lock:**
   - `POST /api/bookings/create-order` locks the room for 15 minutes (`lock_expires_at`) while the guest completes Razorpay checkout.
   - Idempotency key prevents duplicate orders on retries.
3. **Zero Double-Booking Guarantee:**
   - Enforced mathematically in PostgreSQL via `EXCLUDE USING gist` on `CONFIRMED` and `CHECKED_IN` bookings.
4. **Multilingual Malvani Food Rules:**
   - Food rules displayed in **English, Marathi, and Hindi**.
   - Standard menu orders require **≥ 15 hours** advance notice; custom requests require **≥ 24 hours**.
5. **Razorpay KYC & Compliance:**
   - Public pages at `/contact`, `/cancellation-policy`, `/terms`, and `/privacy`.
   - Police Station Guest Register (`guest_kyc_police`) with 1-click CSV export and printable PDF view.
6. **Beta vs. Production Separation:**
   - `develop` branch for Beta testing (`NEXT_PUBLIC_APP_ENV=beta` banner); `main` branch for live Production.
