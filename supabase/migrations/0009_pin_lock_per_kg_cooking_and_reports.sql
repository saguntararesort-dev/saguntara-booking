-- 0009_pin_lock_per_kg_cooking_and_reports.sql
-- Non-destructive migration for PIN Delete-Lock, configurable per-kg cooking rate, decimal weight_kg on food_orders, and booking soft-delete

ALTER TABLE public.homestays
  ADD COLUMN IF NOT EXISTS delete_pin_hash text,
  ADD COLUMN IF NOT EXISTS per_kg_cooking_rate_paise integer NOT NULL DEFAULT 25000 CHECK (per_kg_cooking_rate_paise >= 0);

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.food_orders
  ADD COLUMN IF NOT EXISTS weight_kg numeric(8,3) CHECK (weight_kg IS NULL OR weight_kg > 0),
  ADD COLUMN IF NOT EXISTS is_cooking_service boolean NOT NULL DEFAULT false;
