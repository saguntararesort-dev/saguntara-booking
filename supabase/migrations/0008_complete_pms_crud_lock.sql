-- 0008_complete_pms_crud_lock.sql
-- Phase 1: Multi-room booking_rooms with gist lock, soft-delete columns, housekeeping, GST, supplier_payables, refunds, iCal blocks, and audit_logs

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE public.homestays
  ADD COLUMN IF NOT EXISTS gst_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS gstin text,
  ADD COLUMN IF NOT EXISTS google_review_url text,
  ADD COLUMN IF NOT EXISTS ical_export_token text DEFAULT gen_random_uuid()::text;

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS housekeeping_status text NOT NULL DEFAULT 'CLEAN' CHECK (housekeeping_status IN ('CLEAN', 'DIRTY', 'INSPECTING')),
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.food_menu
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS extra_mattress_qty integer NOT NULL DEFAULT 0 CHECK (extra_mattress_qty >= 0),
  ADD COLUMN IF NOT EXISTS driver_stay_included boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS security_deposit_paise integer NOT NULL DEFAULT 0 CHECK (security_deposit_paise >= 0),
  ADD COLUMN IF NOT EXISTS is_locked boolean NOT NULL DEFAULT false;

-- Multi-room reservation table with PostgreSQL btree_gist overlap lock
CREATE TABLE IF NOT EXISTS public.booking_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  check_in_date date NOT NULL,
  check_out_date date NOT NULL,
  nightly_rate_paise integer NOT NULL CHECK (nightly_rate_paise > 0),
  selected_mode text NOT NULL DEFAULT 'AC' CHECK (selected_mode IN ('AC', 'NON_AC')),
  status text NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (check_out_date > check_in_date),
  EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
  ) WHERE (status IN ('CONFIRMED', 'CHECKED_IN'))
);

-- Owner-only Vendor Khata / Supplier Payables
CREATE TABLE IF NOT EXISTS public.supplier_payables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  supplier_name text NOT NULL,
  amount_paise integer NOT NULL CHECK (amount_paise >= 0),
  paid_paise integer NOT NULL DEFAULT 0 CHECK (paid_paise >= 0),
  due_date date,
  status text NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID', 'PARTIAL', 'PAID')),
  notes text,
  is_archived boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Immutable Refunds Ledger
CREATE TABLE IF NOT EXISTS public.refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
  payment_id uuid REFERENCES public.payments(id) ON DELETE SET NULL,
  razorpay_refund_id text UNIQUE,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSED', 'FAILED')),
  reason text NOT NULL,
  initiated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- External OTA iCal Calendar Blocks (Airbnb / Booking.com)
CREATE TABLE IF NOT EXISTS public.external_calendar_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'ICAL',
  external_uid text NOT NULL,
  summary text,
  start_date date NOT NULL,
  end_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date > start_date),
  UNIQUE (room_id, external_uid)
);

-- Append-Only Security & Financial Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid REFERENCES public.homestays(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  reason text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.booking_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_payables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_calendar_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'booking_rooms' AND policyname = 'Staff manage booking_rooms'
  ) THEN
    CREATE POLICY "Staff manage booking_rooms"
      ON public.booking_rooms FOR ALL TO authenticated
      USING (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager'))
      )
      WITH CHECK (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager'))
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'supplier_payables' AND policyname = 'Owner only supplier_payables'
  ) THEN
    CREATE POLICY "Owner only supplier_payables"
      ON public.supplier_payables FOR ALL TO authenticated
      USING (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'owner')
      )
      WITH CHECK (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'owner')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'refunds' AND policyname = 'Staff insert and view refunds'
  ) THEN
    CREATE POLICY "Staff insert and view refunds"
      ON public.refunds FOR SELECT TO authenticated
      USING (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager'))
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'external_calendar_blocks' AND policyname = 'Staff manage external_calendar_blocks'
  ) THEN
    CREATE POLICY "Staff manage external_calendar_blocks"
      ON public.external_calendar_blocks FOR ALL TO authenticated
      USING (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager'))
      )
      WITH CHECK (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager'))
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'audit_logs' AND policyname = 'Owner read audit_logs'
  ) THEN
    CREATE POLICY "Owner read audit_logs"
      ON public.audit_logs FOR SELECT TO authenticated
      USING (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'owner')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'audit_logs' AND policyname = 'Staff insert audit_logs'
  ) THEN
    CREATE POLICY "Staff insert audit_logs"
      ON public.audit_logs FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager'))
      );
  END IF;
END $$;
