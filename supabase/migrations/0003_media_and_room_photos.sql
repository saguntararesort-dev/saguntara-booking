-- ============================================================================
-- Migration 0003: Room Photos & Customizable Property Photos/Videos Tour
-- ============================================================================

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS image_url text;

CREATE TABLE IF NOT EXISTS public.property_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homestay_id uuid NOT NULL REFERENCES public.homestays(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (
    category IN ('ROOMS', 'BATHROOM', 'BALCONY', 'BEACH', 'KITCHEN', 'VIDEO')
  ),
  media_type text NOT NULL CHECK (media_type IN ('PHOTO', 'VIDEO')),
  title text NOT NULL,
  subtitle text,
  media_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.property_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "property_media_public_read"
  ON public.property_media FOR SELECT
  USING (is_active = true OR public.current_user_role() IN ('owner', 'manager'));

CREATE POLICY "property_media_owner_write"
  ON public.property_media FOR ALL
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');
