-- 0007_homestay_profile_and_inventory_fields.sql
-- Adds public profile/map fields to homestays, barcode/keywords/sub_category to food_menu, and wholesalers table

ALTER TABLE public.homestays
  ADD COLUMN IF NOT EXISTS tagline text DEFAULT 'Coastal Konkan · Authentic Hospitality',
  ADD COLUMN IF NOT EXISTS hero_subtitle text DEFAULT 'Wake up to coconut palms and coastal breezes. Reserve your AC or Non-AC room with just 50% Razorpay advance, instant 15-minute checkout protection, and home-cooked Malvani meals.',
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS google_maps_url text;

ALTER TABLE public.food_menu
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS search_keywords text,
  ADD COLUMN IF NOT EXISTS sub_category text,
  ADD COLUMN IF NOT EXISTS prep_time_mins integer NOT NULL DEFAULT 0 CHECK (prep_time_mins >= 0);

CREATE TABLE IF NOT EXISTS public.wholesalers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (homestay_id, name)
);

ALTER TABLE public.wholesalers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'wholesalers' AND policyname = 'Staff manage wholesalers'
  ) THEN
    CREATE POLICY "Staff manage wholesalers"
      ON public.wholesalers
      FOR ALL
      TO authenticated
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
  END IF;
END $$;
