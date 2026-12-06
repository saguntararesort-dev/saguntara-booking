-- 0006_booking_bills_and_sync.sql
-- Adds per-booking draft/finalized bill tracking, extra charges, and idempotent offline sync support

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS extra_charges_paise integer NOT NULL DEFAULT 0 CHECK (extra_charges_paise >= 0),
  ADD COLUMN IF NOT EXISTS bill_status text NOT NULL DEFAULT 'DRAFT' CHECK (bill_status IN ('DRAFT', 'FINALIZED')),
  ADD COLUMN IF NOT EXISTS bill_updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency_key
  ON public.payments (idempotency_key)
  WHERE idempotency_key IS NOT NULL;
