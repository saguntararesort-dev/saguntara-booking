# API.md — Route Handlers & Contracts

All API routes validate inputs with Zod (`400 Bad Request` on invalid payloads) and never trust client-supplied prices or roles.

## Public & Booking Endpoints
| Method & Path | Auth | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | Healthcheck for Docker/monitoring | `200` |
| `GET /api/rooms/search` | Public | Search available rooms with server-calculated pricing & 50% advance | `200`, `400`, `500` |
| `POST /api/bookings/create-order` | Public / Guest | Zod validation, 15-min soft lock, idempotency check, Razorpay 50% advance order | `200` (idempotent), `201`, `400`, `404`, `409`, `500` |
| `POST /api/webhooks/razorpay` | HMAC-SHA256 | Verifies `x-razorpay-signature` via `crypto.timingSafeEqual`, confirms booking, logs WhatsApp payload | `200`, `400`, `404`, `409`, `500` |
| `POST /api/food-orders` | Authenticated | Enforces 15h (standard) / 24h (custom) Malvani lead times; updates booking food total | `201`, `400`, `401`, `403`, `404`, `422`, `500` |
| `POST /api/auth/staff-signup` | Bootstrap / Invite | First-owner bootstrap (`ownerCount === 0`) or `STAFF_SIGNUP_INVITE_CODE` verified via `timingSafeEqual` | `201`, `400`, `403`, `500` |

## Protected Dashboard Endpoints
| Method & Path | Allowed Roles | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `POST /api/dashboard/walk-in` | `owner`, `manager` | Immediately creates `CONFIRMED` Walk-In/Phone booking (`23P01` → `409`) | `201`, `400`, `401`, `403`, `404`, `409`, `500` |
| `GET /api/dashboard/police-register` | `owner`, `manager` | Returns guest KYC records as JSON or sanitized CSV (`?format=csv`) | `200`, `401`, `403`, `500` |
| `GET, POST /api/dashboard/expenses` | `owner` **only** | List or record homestay expenses | `200`, `201`, `400`, `401`, `403`, `500` |
| `GET /api/dashboard/profit` | `owner` **only** | Date-range revenue, expense & net profit via `get_owner_profit_summary` RPC | `200`, `400`, `401`, `403`, `500` |
| `POST /api/dashboard/settings/homestay` | `owner` **only** | Create or update `homestays` profile & multilingual food rules | `200`, `201`, `400`, `401`, `403`, `500` |
| `POST, PATCH /api/dashboard/settings/rooms` | `owner` **only** | Add rooms or toggle `is_active` | `200`, `201`, `400`, `401`, `403`, `500` |
| `POST, PATCH /api/dashboard/settings/menu` | `owner` **only** | Add Malvani menu items or toggle `is_available` | `200`, `201`, `400`, `401`, `403`, `500` |
| `POST /api/dashboard/settings/staff` | `owner` **only** | Create `manager` or `owner` account from dashboard | `201`, `400`, `401`, `403`, `500` |
