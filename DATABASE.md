# DATABASE.md — PostgreSQL Schema, Locks & RLS

Schema migration: [supabase/migrations/0001_initial_schema.sql](./supabase/migrations/0001_initial_schema.sql)  
Generated TypeScript types: [src/types/database.ts](./src/types/database.ts)

---

## 1. Extensions & Enums
- **Extensions:** `pgcrypto`, `btree_gist`
- **Enums:** `user_role` (`owner`, `manager`, `guest`), `room_category` (`AC`, `NON_AC`), `booking_status` (`PENDING_PAYMENT`, `CONFIRMED`, `CHECKED_IN`, `CHECKED_OUT`, `CANCELLED`, `EXPIRED`), `booking_source` (`ONLINE`, `WALK_IN`, `PHONE`), `food_category` (`FISH`, `CHICKEN`, `VEG`, `MALVANI_NASHTA`), `food_order_status` (`PENDING`, `CONFIRMED`, `SERVED`, `CANCELLED`).

---

## 2. Tables (9 Core Tables)
1. `homestays` — Property info, check-in/out times, and `food_rules_en` / `food_rules_hi` / `food_rules_mr`.
2. `profiles` — Linked to `auth.users(id)` via `handle_new_user()` trigger (always defaults to `guest`).
3. `rooms` — `AC` / `NON_AC` rooms, `base_rate_paise`, `extra_adult_rate_paise`, capacity, `amenities[]`.
4. `seasonal_pricing` — Date-range nightly rate overrides per room.
5. `bookings` — Reservations with `lock_expires_at` (15-min soft lock), `idempotency_key`, `razorpay_order_id`, and `source`.
6. `guest_kyc_police` — Statutory guest KYC fields for Police Station Register export.
7. `food_menu` — Multilingual Malvani dishes (`name_en`, `name_hi`, `name_mr`) and prices in paise.
8. `food_orders` — Meal orders linked to `bookings` with `meal_slot` and `scheduled_for`.
9. `expenses` — Homestay operational expenses (**owner-only**).

---

## 3. Mathematical Double-Booking Exclusion
```sql
CONSTRAINT prevent_double_booking EXCLUDE USING gist (
  room_id WITH =,
  daterange(check_in_date, check_out_date, '[)') WITH &&
) WHERE (status IN ('CONFIRMED', 'CHECKED_IN'))
```
Uses half-open `[)` date ranges so same-day check-out (10:00 AM) and check-in (12:00 PM) succeed while overlapping nights are rejected with PostgreSQL error `23P01`.

---

## 4. Row-Level Security (RLS) & Owner RPC
- RLS is enabled on **all 9 tables**, using `SECURITY DEFINER` helper `public.current_user_role()` to avoid recursive policy evaluation.
- `expenses` and `public.get_owner_profit_summary(p_start_date, p_end_date)` are strictly restricted to `owner`.
