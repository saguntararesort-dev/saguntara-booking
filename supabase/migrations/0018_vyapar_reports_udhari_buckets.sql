-- 0018_vyapar_reports_udhari_buckets.sql
-- Upgrades Saguntara finance schema for Vyapar-style accounting:
-- 1. gross/discount/net columns on booking_rooms and food_orders
-- 2. vendor_name, payment_status (PAID | UDHARI_PENDING), paid_at on expenses
-- 3. profit_buckets & profit_bucket_transfers tables with owner-only RLS
-- 4. Pre-seeds default Smart Profit Buckets

-- 1. Line-item accounting columns on booking_rooms
ALTER TABLE public.booking_rooms
  ADD COLUMN IF NOT EXISTS gross_amount_paise integer,
  ADD COLUMN IF NOT EXISTS discount_amount_paise integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_amount_paise integer;

UPDATE public.booking_rooms
SET
  gross_amount_paise = COALESCE(
    gross_amount_paise,
    GREATEST(0, (check_out_date - check_in_date)) * nightly_rate_paise
  ),
  net_amount_paise = COALESCE(
    net_amount_paise,
    GREATEST(0, (check_out_date - check_in_date)) * nightly_rate_paise - discount_amount_paise
  )
WHERE gross_amount_paise IS NULL OR net_amount_paise IS NULL;

-- 2. Line-item accounting columns on food_orders
ALTER TABLE public.food_orders
  ADD COLUMN IF NOT EXISTS gross_amount_paise integer,
  ADD COLUMN IF NOT EXISTS discount_amount_paise integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_amount_paise integer;

UPDATE public.food_orders
SET
  gross_amount_paise = COALESCE(gross_amount_paise, total_price_paise),
  net_amount_paise = COALESCE(net_amount_paise, GREATEST(0, total_price_paise - discount_amount_paise))
WHERE gross_amount_paise IS NULL OR net_amount_paise IS NULL;

-- 3. Vendor Udhari (Accounts Payable) columns on expenses
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS vendor_name text,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'PAID',
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expenses_payment_status_check'
  ) THEN
    ALTER TABLE public.expenses
      ADD CONSTRAINT expenses_payment_status_check
      CHECK (payment_status IN ('PAID', 'UDHARI_PENDING'));
  END IF;
END $$;

UPDATE public.expenses
SET paid_at = COALESCE(paid_at, created_at)
WHERE payment_status = 'PAID' AND paid_at IS NULL;

-- 4. Smart Profit Buckets & Transfers
CREATE TABLE IF NOT EXISTS public.profit_buckets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL CHECK (
    category IN ('EMI', 'MAINTENANCE', 'VENDOR_RESERVE', 'OFF_SEASON', 'INVESTMENT', 'OWNER_DRAW')
  ),
  monthly_target_paise integer NOT NULL DEFAULT 0 CHECK (monthly_target_paise >= 0),
  total_goal_paise integer NOT NULL DEFAULT 0 CHECK (total_goal_paise >= 0),
  transferred_total_paise integer NOT NULL DEFAULT 0 CHECK (transferred_total_paise >= 0),
  priority_order integer NOT NULL DEFAULT 10 CHECK (priority_order >= 1),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profit_bucket_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id uuid NOT NULL REFERENCES public.profit_buckets(id) ON DELETE CASCADE,
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  period_month text NOT NULL,
  notes text,
  transferred_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  transferred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profit_buckets_homestay ON public.profit_buckets(homestay_id, priority_order);
CREATE INDEX IF NOT EXISTS idx_profit_bucket_transfers_month ON public.profit_bucket_transfers(period_month, bucket_id);

-- Owner-only RLS
ALTER TABLE public.profit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profit_bucket_transfers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profit_buckets_owner_all" ON public.profit_buckets;
CREATE POLICY "profit_buckets_owner_all"
  ON public.profit_buckets FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner'
    )
  );

DROP POLICY IF EXISTS "profit_bucket_transfers_owner_all" ON public.profit_bucket_transfers;
CREATE POLICY "profit_bucket_transfers_owner_all"
  ON public.profit_bucket_transfers FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner'
    )
  );

-- Pre-seed default Smart Profit Buckets
DO $$
DECLARE
  v_homestay_id uuid;
BEGIN
  SELECT id INTO v_homestay_id FROM public.homestays LIMIT 1;
  IF v_homestay_id IS NOT NULL THEN
    INSERT INTO public.profit_buckets (homestay_id, name, category, monthly_target_paise, total_goal_paise, priority_order)
    SELECT v_homestay_id, v.name, v.category, v.monthly_target_paise, v.total_goal_paise, v.priority_order
    FROM (VALUES
      ('Home Loan EMI', 'EMI', 1250000, 0, 1),
      ('Bajaj Finance EMI', 'EMI', 800000, 0, 2),
      ('Child LIC', 'INVESTMENT', 83400, 0, 3),
      ('Alto Fuel Budget', 'MAINTENANCE', 300000, 0, 4),
      ('Vendor Udhari Buffer', 'VENDOR_RESERVE', 500000, 0, 5),
      ('Damp-Proofing Fund', 'MAINTENANCE', 0, 20000000, 6),
      ('Off-Season EMI Reserve', 'OFF_SEASON', 1000000, 0, 7)
    ) AS v(name, category, monthly_target_paise, total_goal_paise, priority_order)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.profit_buckets pb
      WHERE pb.homestay_id = v_homestay_id AND lower(pb.name) = lower(v.name)
    );
  END IF;
END $$;
