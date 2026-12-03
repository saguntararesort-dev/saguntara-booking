-- ============================================================================
-- Saguntara Homestay — Initial PostgreSQL Schema, Double-Booking Lock & RLS
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Custom Enums
CREATE TYPE public.user_role AS ENUM ('owner', 'manager', 'guest');
CREATE TYPE public.room_category AS ENUM ('AC', 'NON_AC');
CREATE TYPE public.booking_status AS ENUM (
  'PENDING_PAYMENT',
  'CONFIRMED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'CANCELLED',
  'EXPIRED'
);
CREATE TYPE public.booking_source AS ENUM ('ONLINE', 'WALK_IN', 'PHONE');
CREATE TYPE public.food_category AS ENUM ('FISH', 'CHICKEN', 'VEG', 'MALVANI_NASHTA');
CREATE TYPE public.food_order_status AS ENUM ('PENDING', 'CONFIRMED', 'SERVED', 'CANCELLED');

-- 3. Utility Trigger Function for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 4. Tables

-- 4.1 Homestays (includes multilingual Marathi / Hindi / English food rules)
CREATE TABLE public.homestays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  address text NOT NULL,
  phone text NOT NULL,
  email text,
  check_in_time time NOT NULL DEFAULT '12:00:00',
  check_out_time time NOT NULL DEFAULT '10:00:00',
  food_rules_en text NOT NULL,
  food_rules_hi text NOT NULL,
  food_rules_mr text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_homestays_updated_at
  BEFORE UPDATE ON public.homestays
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4.2 Profiles (owner | manager | guest)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  email text,
  role public.user_role NOT NULL DEFAULT 'guest',
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'mr')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on Supabase Auth signup (always defaults to 'guest')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.phone,
    NEW.email,
    'guest'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helper function to read current user's role without RLS recursion
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- 4.3 Rooms (AC | NON_AC)
CREATE TABLE public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  name text NOT NULL,
  room_number text NOT NULL,
  category public.room_category NOT NULL,
  base_rate_paise integer NOT NULL CHECK (base_rate_paise > 0),
  extra_adult_rate_paise integer NOT NULL DEFAULT 0 CHECK (extra_adult_rate_paise >= 0),
  max_adults integer NOT NULL DEFAULT 2 CHECK (max_adults > 0),
  max_children integer NOT NULL DEFAULT 2 CHECK (max_children >= 0),
  amenities text[] NOT NULL DEFAULT '{}',
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (homestay_id, room_number)
);

CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4.4 Seasonal Pricing Overrides
CREATE TABLE public.seasonal_pricing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  label text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  nightly_rate_paise integer NOT NULL CHECK (nightly_rate_paise > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_seasonal_dates CHECK (end_date >= start_date)
);

CREATE INDEX idx_seasonal_pricing_room_dates
  ON public.seasonal_pricing (room_id, start_date, end_date);

-- 4.5 Bookings (15-min soft lock + mathematical double-booking exclusion)
CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text NOT NULL UNIQUE,
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE RESTRICT,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  guest_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  guest_name text NOT NULL,
  guest_phone text NOT NULL,
  guest_email text,
  check_in_date date NOT NULL,
  check_out_date date NOT NULL,
  adults integer NOT NULL CHECK (adults > 0),
  children integer NOT NULL DEFAULT 0 CHECK (children >= 0),
  status public.booking_status NOT NULL DEFAULT 'PENDING_PAYMENT',
  source public.booking_source NOT NULL DEFAULT 'ONLINE',
  room_total_paise integer NOT NULL CHECK (room_total_paise >= 0),
  food_total_paise integer NOT NULL DEFAULT 0 CHECK (food_total_paise >= 0),
  discount_paise integer NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  advance_amount_paise integer NOT NULL CHECK (advance_amount_paise >= 0),
  advance_paid_paise integer NOT NULL DEFAULT 0 CHECK (advance_paid_paise >= 0),
  final_balance_paise integer NOT NULL DEFAULT 0 CHECK (final_balance_paise >= 0),
  idempotency_key text UNIQUE,
  razorpay_order_id text UNIQUE,
  razorpay_payment_id text,
  lock_expires_at timestamptz,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_booking_dates CHECK (check_out_date > check_in_date),
  CONSTRAINT prevent_double_booking EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
  ) WHERE (status IN ('CONFIRMED', 'CHECKED_IN'))
);

CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_bookings_room_dates
  ON public.bookings (room_id, check_in_date, check_out_date);
CREATE INDEX idx_bookings_guest_id
  ON public.bookings (guest_id);
CREATE INDEX idx_bookings_status_lock
  ON public.bookings (status, lock_expires_at);

-- 4.6 Guest KYC & Police Register
CREATE TABLE public.guest_kyc_police (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  age integer NOT NULL CHECK (age > 0 AND age <= 120),
  gender text NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
  phone text NOT NULL,
  address text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  nationality text NOT NULL DEFAULT 'Indian',
  id_type text NOT NULL CHECK (id_type IN ('AADHAAR', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID')),
  id_number_masked text NOT NULL,
  coming_from text NOT NULL,
  going_to text NOT NULL,
  purpose_of_visit text NOT NULL DEFAULT 'Tourism',
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_guest_kyc_booking_id ON public.guest_kyc_police (booking_id);

-- 4.7 Malvani Food Menu
CREATE TABLE public.food_menu (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  name_en text NOT NULL,
  name_hi text NOT NULL,
  name_mr text NOT NULL,
  description_en text,
  category public.food_category NOT NULL,
  price_paise integer NOT NULL CHECK (price_paise >= 0),
  is_custom_request boolean NOT NULL DEFAULT false,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_food_menu_updated_at
  BEFORE UPDATE ON public.food_menu
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4.8 Food Orders
CREATE TABLE public.food_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.food_menu(id) ON DELETE SET NULL,
  item_name_snapshot text NOT NULL,
  category public.food_category NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_paise integer NOT NULL CHECK (unit_price_paise >= 0),
  total_price_paise integer NOT NULL CHECK (total_price_paise >= 0),
  is_custom_request boolean NOT NULL DEFAULT false,
  custom_notes text,
  meal_slot text NOT NULL CHECK (meal_slot IN ('BREAKFAST', 'LUNCH', 'DINNER')),
  scheduled_for timestamptz NOT NULL,
  status public.food_order_status NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_food_orders_updated_at
  BEFORE UPDATE ON public.food_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_food_orders_booking_id ON public.food_orders (booking_id);

-- 4.9 Expenses (Owner-only access)
CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (
    category IN ('GROCERY', 'SEAFOOD', 'ELECTRICITY', 'MAINTENANCE', 'STAFF', 'LAUNDRY', 'OTHER')
  ),
  description text NOT NULL,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  expense_date date NOT NULL,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_expenses_date ON public.expenses (expense_date);

-- 5. Owner-Only Profit Summary RPC
CREATE OR REPLACE FUNCTION public.get_owner_profit_summary(
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  room_revenue_paise bigint,
  food_revenue_paise bigint,
  total_revenue_paise bigint,
  total_expenses_paise bigint,
  net_profit_paise bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
  v_room_rev bigint;
  v_food_rev bigint;
  v_expenses bigint;
BEGIN
  v_role := public.current_user_role();
  IF v_role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Forbidden: owner role required for profit summary';
  END IF;

  SELECT
    COALESCE(SUM(GREATEST(room_total_paise - discount_paise, 0)), 0),
    COALESCE(SUM(food_total_paise), 0)
  INTO v_room_rev, v_food_rev
  FROM public.bookings
  WHERE status IN ('CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT')
    AND check_in_date >= p_start_date
    AND check_in_date <= p_end_date;

  SELECT COALESCE(SUM(amount_paise), 0)
  INTO v_expenses
  FROM public.expenses
  WHERE expense_date >= p_start_date
    AND expense_date <= p_end_date;

  RETURN QUERY SELECT
    v_room_rev,
    v_food_rev,
    v_room_rev + v_food_rev,
    v_expenses,
    (v_room_rev + v_food_rev) - v_expenses;
END;
$$;

-- 6. Mandatory Row-Level Security (RLS)

ALTER TABLE public.homestays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasonal_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_kyc_police ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- 6.1 Homestays policies
CREATE POLICY "homestays_public_read"
  ON public.homestays FOR SELECT
  USING (true);

CREATE POLICY "homestays_owner_write"
  ON public.homestays FOR ALL
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');

-- 6.2 Profiles policies
CREATE POLICY "profiles_self_read"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "profiles_self_update"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

CREATE POLICY "profiles_owner_manage"
  ON public.profiles FOR ALL
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');

-- 6.3 Rooms policies
CREATE POLICY "rooms_public_read"
  ON public.rooms FOR SELECT
  USING (is_active = true OR public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "rooms_owner_write"
  ON public.rooms FOR ALL
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');

-- 6.4 Seasonal pricing policies
CREATE POLICY "seasonal_pricing_public_read"
  ON public.seasonal_pricing FOR SELECT
  USING (true);

CREATE POLICY "seasonal_pricing_owner_write"
  ON public.seasonal_pricing FOR ALL
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');

-- 6.5 Bookings policies
CREATE POLICY "bookings_guest_read_own"
  ON public.bookings FOR SELECT
  USING (
    guest_id = auth.uid()
    OR public.current_user_role() IN ('owner', 'manager')
  );

CREATE POLICY "bookings_staff_insert"
  ON public.bookings FOR INSERT
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "bookings_staff_update"
  ON public.bookings FOR UPDATE
  USING (public.current_user_role() IN ('owner', 'manager'))
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "bookings_owner_delete"
  ON public.bookings FOR DELETE
  USING (public.current_user_role() = 'owner');

-- 6.6 Guest KYC Police Register policies
CREATE POLICY "kyc_read_own_or_staff"
  ON public.guest_kyc_police FOR SELECT
  USING (
    public.current_user_role() IN ('owner', 'manager')
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = guest_kyc_police.booking_id
        AND b.guest_id = auth.uid()
    )
  );

CREATE POLICY "kyc_insert_own_or_staff"
  ON public.guest_kyc_police FOR INSERT
  WITH CHECK (
    public.current_user_role() IN ('owner', 'manager')
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = guest_kyc_police.booking_id
        AND b.guest_id = auth.uid()
    )
  );

CREATE POLICY "kyc_staff_update"
  ON public.guest_kyc_police FOR UPDATE
  USING (public.current_user_role() IN ('owner', 'manager'))
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

-- 6.7 Food Menu policies
CREATE POLICY "food_menu_public_read"
  ON public.food_menu FOR SELECT
  USING (is_available = true OR public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "food_menu_staff_write"
  ON public.food_menu FOR ALL
  USING (public.current_user_role() IN ('owner', 'manager'))
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

-- 6.8 Food Orders policies
CREATE POLICY "food_orders_read_own_or_staff"
  ON public.food_orders FOR SELECT
  USING (
    public.current_user_role() IN ('owner', 'manager')
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = food_orders.booking_id
        AND b.guest_id = auth.uid()
    )
  );

CREATE POLICY "food_orders_staff_write"
  ON public.food_orders FOR ALL
  USING (public.current_user_role() IN ('owner', 'manager'))
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

-- 6.9 Expenses policies (STRICTLY OWNER ONLY)
CREATE POLICY "expenses_owner_only"
  ON public.expenses FOR ALL
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');
