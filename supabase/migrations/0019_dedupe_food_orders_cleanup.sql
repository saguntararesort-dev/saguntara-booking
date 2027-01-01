-- =============================================================================
-- 0019_dedupe_food_orders_cleanup.sql
-- Safe duplicate food_orders inspection, deduplication, and total recalculation
-- Target booking example: 9811ae49-51fc-4b7f-89ee-237d37ab685a (#SGT-20261218-1280)
-- =============================================================================

-- STEP 1: READ-ONLY PREVIEW (run this first to inspect duplicates)
-- For booking 9811ae49-51fc-4b7f-89ee-237d37ab685a:
SELECT
  booking_id,
  order_date,
  item_name_snapshot,
  quantity,
  unit_price_paise,
  COUNT(*) AS duplicate_count,
  SUM(total_price_paise) / 100.0 AS current_total_inr,
  MIN(total_price_paise) / 100.0 AS expected_single_inr
FROM public.food_orders
WHERE booking_id = '9811ae49-51fc-4b7f-89ee-237d37ab685a'
GROUP BY booking_id, order_date, item_name_snapshot, quantity, unit_price_paise
HAVING COUNT(*) > 1
ORDER BY order_date, item_name_snapshot;

-- Across ALL bookings:
SELECT
  booking_id,
  order_date,
  item_name_snapshot,
  quantity,
  unit_price_paise,
  COUNT(*) AS duplicate_count
FROM public.food_orders
GROUP BY booking_id, order_date, item_name_snapshot, quantity, unit_price_paise
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC, booking_id, order_date;

-- =============================================================================
-- STEP 2: SAFE DEDUPLICATION (keeps the earliest 1 row, removes ghost copies)
-- Run inside a transaction when ready:
-- =============================================================================
BEGIN;

WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY booking_id, order_date, lower(trim(item_name_snapshot)), quantity, unit_price_paise
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.food_orders
)
DELETE FROM public.food_orders fo
USING ranked r
WHERE fo.id = r.id
  AND r.rn > 1;

-- =============================================================================
-- STEP 3: RECALCULATE BOOKING FOOD TOTALS & BALANCE DUE
-- =============================================================================
WITH food_sums AS (
  SELECT
    booking_id,
    COALESCE(SUM(total_price_paise), 0)::integer AS true_food_total_paise
  FROM public.food_orders
  GROUP BY booking_id
)
UPDATE public.bookings b
SET
  food_total_paise = COALESCE(fs.true_food_total_paise, 0),
  final_balance_paise = GREATEST(
    0,
    b.room_total_paise
    + COALESCE(fs.true_food_total_paise, 0)
    + COALESCE(b.extra_charges_paise, 0)
    - COALESCE(b.discount_paise, 0)
    - COALESCE(b.advance_paid_paise, 0)
  ),
  bill_updated_at = now()
FROM (
  SELECT id FROM public.bookings
) all_b
LEFT JOIN food_sums fs ON fs.booking_id = all_b.id
WHERE b.id = all_b.id;

COMMIT;
