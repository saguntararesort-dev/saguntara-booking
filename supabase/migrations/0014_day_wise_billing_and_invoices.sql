-- 0014_day_wise_billing_and_invoices.sql
-- Adds order_date to food_orders for day-wise billing and creates persistent invoices table with template preference & audit timestamps.

ALTER TABLE public.food_orders
  ADD COLUMN IF NOT EXISTS order_date date NOT NULL DEFAULT CURRENT_DATE;

UPDATE public.food_orders
SET order_date = COALESCE((scheduled_for AT TIME ZONE 'Asia/Kolkata')::date, (created_at AT TIME ZONE 'Asia/Kolkata')::date, CURRENT_DATE)
WHERE order_date = CURRENT_DATE AND scheduled_for IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_food_orders_booking_order_date
  ON public.food_orders (booking_id, order_date);

CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  invoice_number text NOT NULL UNIQUE,
  template_id text NOT NULL DEFAULT 'COASTAL_CLASSIC'
    CHECK (template_id IN ('COASTAL_CLASSIC', 'MINIMAL_MODERN', 'WARM_KONKAN')),
  status text NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'FINALIZED')),
  snapshot_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  edited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  edited_at timestamptz NOT NULL DEFAULT now(),
  finalized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_booking_id ON public.invoices (booking_id);

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoices_staff_all" ON public.invoices;
CREATE POLICY "invoices_staff_all"
  ON public.invoices FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager')
    )
  );

DROP POLICY IF EXISTS "invoices_guest_read_own" ON public.invoices;
CREATE POLICY "invoices_guest_read_own"
  ON public.invoices FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = invoices.booking_id AND b.guest_id = auth.uid()
    )
  );
