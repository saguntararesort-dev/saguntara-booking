-- ============================================================================
-- Migration 0005: Room Wizard Specs, Custom Amenities, Polymorphic Inventory & Waste Logs
-- ============================================================================

-- 1. Upgrade public.rooms with bed, bathroom, balcony, weekend rate, discounts & categorized photos
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS bed_type text NOT NULL DEFAULT 'QUEEN'
    CHECK (bed_type IN ('KING', 'QUEEN', 'TWIN', 'EXTRA_MATTRESS')),
  ADD COLUMN IF NOT EXISTS bathroom_type text NOT NULL DEFAULT 'ATTACHED_WESTERN'
    CHECK (bathroom_type IN ('ATTACHED_WESTERN', 'ATTACHED_INDIAN')),
  ADD COLUMN IF NOT EXISTS has_balcony boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS weekend_rate_paise integer
    CHECK (weekend_rate_paise IS NULL OR weekend_rate_paise > 0),
  ADD COLUMN IF NOT EXISTS discount_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS discount_percent integer NOT NULL DEFAULT 0
    CHECK (discount_percent BETWEEN 0 AND 80),
  ADD COLUMN IF NOT EXISTS photos jsonb NOT NULL DEFAULT '{"hero": null, "bathroom": null, "balcony": null, "gallery": []}'::jsonb;

-- 2. Reusable Custom Amenities per Homestay
CREATE TABLE IF NOT EXISTS public.custom_amenities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (homestay_id, label)
);

ALTER TABLE public.custom_amenities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "custom_amenities_public_read"
  ON public.custom_amenities FOR SELECT
  USING (true);

CREATE POLICY "custom_amenities_staff_write"
  ON public.custom_amenities FOR ALL
  USING (public.current_user_role() IN ('owner', 'manager'))
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

-- 3. Upgrade public.food_menu to Polymorphic Inventory (In-House / Retail / Outsourced)
ALTER TABLE public.food_menu
  ADD COLUMN IF NOT EXISTS item_type text NOT NULL DEFAULT 'IN_HOUSE'
    CHECK (item_type IN ('IN_HOUSE', 'RETAIL', 'OUTSOURCED')),
  ADD COLUMN IF NOT EXISTS cuisine_type text
    CHECK (cuisine_type IS NULL OR cuisine_type IN ('MALVANI_AUTHENTIC', 'INDIAN', 'CHINESE', 'BEVERAGE', 'OTHER')),
  ADD COLUMN IF NOT EXISTS meal_slot text
    CHECK (meal_slot IS NULL OR meal_slot IN ('NASHTA', 'LUNCH', 'DINNER', 'SNACKS', 'ALL_DAY')),
  ADD COLUMN IF NOT EXISTS unit text NOT NULL DEFAULT 'PLATE'
    CHECK (unit IN ('PLATE', 'BOTTLE', 'CAN', 'PIECE', 'PACK')),
  ADD COLUMN IF NOT EXISTS purchase_price_paise integer NOT NULL DEFAULT 0
    CHECK (purchase_price_paise >= 0),
  ADD COLUMN IF NOT EXISTS current_stock integer NOT NULL DEFAULT 0
    CHECK (current_stock >= 0),
  ADD COLUMN IF NOT EXISTS low_stock_limit integer NOT NULL DEFAULT 5
    CHECK (low_stock_limit >= 0),
  ADD COLUMN IF NOT EXISTS supplier_name text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS show_on_booking_site boolean NOT NULL DEFAULT true;

-- 4. Daily Waste & Home-Use Settlement Logger
CREATE TABLE IF NOT EXISTS public.daily_waste_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL REFERENCES public.food_menu(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  ordered_qty integer NOT NULL DEFAULT 0 CHECK (ordered_qty >= 0),
  billed_qty integer NOT NULL DEFAULT 0 CHECK (billed_qty >= 0),
  wasted_qty integer NOT NULL DEFAULT 0 CHECK (wasted_qty >= 0),
  home_use_qty integer NOT NULL DEFAULT 0 CHECK (home_use_qty >= 0),
  loss_amount_paise integer NOT NULL DEFAULT 0 CHECK (loss_amount_paise >= 0),
  notes text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_waste_logs_date ON public.daily_waste_logs (log_date);

ALTER TABLE public.daily_waste_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "waste_logs_staff_read_insert"
  ON public.daily_waste_logs FOR SELECT
  USING (public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "waste_logs_staff_insert"
  ON public.daily_waste_logs FOR INSERT
  WITH CHECK (public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "waste_logs_owner_delete"
  ON public.daily_waste_logs FOR DELETE
  USING (public.current_user_role() = 'owner');
