-- ============================================================================
-- Migration 0004: Hotel Folio (Ledger), Payments, Webhook Dedup & Clickwrap
-- ============================================================================

-- 1. Policy Consent, Peak Season & Refund Columns on bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS policy_version text NOT NULL DEFAULT '2026-12-v1',
  ADD COLUMN IF NOT EXISTS is_peak_season boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS policy_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS guest_ip_address text,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS convenience_fee_paise integer NOT NULL DEFAULT 0 CHECK (convenience_fee_paise >= 0),
  ADD COLUMN IF NOT EXISTS refund_amount_paise integer NOT NULL DEFAULT 0 CHECK (refund_amount_paise >= 0),
  ADD COLUMN IF NOT EXISTS refund_status text NOT NULL DEFAULT 'NONE' CHECK (refund_status IN ('NONE', 'PENDING', 'PROCESSED', 'FAILED')),
  ADD COLUMN IF NOT EXISTS razorpay_refund_id text;

-- 2. Immutable Payments Ledger (Insert & Select only — no Delete/Update)
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
  payment_type text NOT NULL CHECK (payment_type IN ('ADVANCE', 'BALANCE', 'REFUND', 'ADJUSTMENT')),
  mode text NOT NULL CHECK (mode IN ('CASH', 'RAZORPAY_ONLINE', 'UPI_QR')),
  base_amount_paise integer NOT NULL,
  convenience_fee_paise integer NOT NULL DEFAULT 0 CHECK (convenience_fee_paise >= 0),
  gross_amount_paise integer NOT NULL,
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_refund_id text,
  notes text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON public.payments (booking_id);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payments_read_own_or_staff"
  ON public.payments FOR SELECT
  USING (
    public.current_user_role() IN ('owner', 'manager')
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payments.booking_id
        AND b.guest_id = auth.uid()
    )
  );

CREATE POLICY "payments_staff_insert"
  ON public.payments FOR INSERT
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

-- 3. Webhook Deduplication Table
CREATE TABLE IF NOT EXISTS public.webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
