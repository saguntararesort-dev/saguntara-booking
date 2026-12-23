-- 0017_customers_party_wise.sql
-- Party-Wise (Customer-Wise) relational refactor:
-- 1. Creates public.customers master table (indexed full_name & unique phone)
-- 2. Adds customer_id FK to bookings, food_orders, and invoices
-- 3. Extracts unique (guest_name, phone) pairs from existing bookings and backfills customer_id
-- 4. Configures RLS policies for owner & manager

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid REFERENCES public.homestays(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone text NOT NULL UNIQUE,
  email text,
  address text,
  id_type text,
  id_number text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_full_name
  ON public.customers USING btree (lower(full_name));

CREATE INDEX IF NOT EXISTS idx_customers_phone
  ON public.customers USING btree (phone);

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE public.food_orders
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_bookings_customer_id ON public.bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_food_orders_customer_id ON public.food_orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON public.invoices(customer_id);

-- Backfill unique (guest_name, phone) pairs from existing bookings
INSERT INTO public.customers (homestay_id, full_name, phone, email)
SELECT DISTINCT ON (
  CASE
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 12
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '91%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 3)
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 11
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '0%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 2)
    ELSE regexp_replace(b.guest_phone, '[^0-9]', '', 'g')
  END
)
  b.homestay_id,
  COALESCE(NULLIF(trim(b.guest_name), ''), 'Guest'),
  CASE
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 12
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '91%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 3)
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 11
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '0%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 2)
    ELSE regexp_replace(b.guest_phone, '[^0-9]', '', 'g')
  END AS normalized_phone,
  NULLIF(trim(b.guest_email), '')
FROM public.bookings b
WHERE b.guest_phone IS NOT NULL
  AND length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) >= 10
ORDER BY
  CASE
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 12
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '91%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 3)
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 11
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '0%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 2)
    ELSE regexp_replace(b.guest_phone, '[^0-9]', '', 'g')
  END,
  b.created_at DESC
ON CONFLICT (phone) DO NOTHING;

-- Backfill bookings.customer_id
UPDATE public.bookings b
SET customer_id = c.id
FROM public.customers c
WHERE b.customer_id IS NULL
  AND c.phone = CASE
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 12
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '91%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 3)
    WHEN length(regexp_replace(b.guest_phone, '[^0-9]', '', 'g')) = 11
      AND regexp_replace(b.guest_phone, '[^0-9]', '', 'g') LIKE '0%'
      THEN substr(regexp_replace(b.guest_phone, '[^0-9]', '', 'g'), 2)
    ELSE regexp_replace(b.guest_phone, '[^0-9]', '', 'g')
  END;

-- Backfill food_orders.customer_id
UPDATE public.food_orders fo
SET customer_id = b.customer_id
FROM public.bookings b
WHERE fo.booking_id = b.id
  AND fo.customer_id IS NULL
  AND b.customer_id IS NOT NULL;

-- Backfill invoices.customer_id
UPDATE public.invoices inv
SET customer_id = b.customer_id
FROM public.bookings b
WHERE inv.booking_id = b.id
  AND inv.customer_id IS NULL
  AND b.customer_id IS NOT NULL;

-- Enrich customers with latest KYC address / ID if available
UPDATE public.customers c
SET
  address = COALESCE(c.address, NULLIF(trim(k.address), '')),
  id_type = COALESCE(c.id_type, k.id_type::text),
  id_number = COALESCE(c.id_number, k.id_number_masked)
FROM public.guest_kyc_police k
JOIN public.bookings b ON b.id = k.booking_id
WHERE b.customer_id = c.id;

-- Enable RLS
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "customers_staff_select" ON public.customers;
CREATE POLICY "customers_staff_select"
  ON public.customers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager')
    )
  );

DROP POLICY IF EXISTS "customers_staff_insert" ON public.customers;
CREATE POLICY "customers_staff_insert"
  ON public.customers FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager')
    )
  );

DROP POLICY IF EXISTS "customers_staff_update" ON public.customers;
CREATE POLICY "customers_staff_update"
  ON public.customers FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager')
    )
  );
