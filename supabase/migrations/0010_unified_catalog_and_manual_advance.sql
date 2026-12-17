-- 0010_unified_catalog_and_manual_advance.sql
-- Adds item_code (SKU) and is_price_editable to food_menu, BANK_TRANSFER mode to payments, and pre-seeds RM-101..103, FD-SLD-S, FD-SLD-L, BV-CD-01

ALTER TABLE public.food_menu
  ADD COLUMN IF NOT EXISTS item_code text,
  ADD COLUMN IF NOT EXISTS is_price_editable boolean NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_food_menu_item_code_unique
  ON public.food_menu (homestay_id, item_code)
  WHERE item_code IS NOT NULL;

DO $$
DECLARE
  v_homestay_id uuid;
BEGIN
  SELECT id INTO v_homestay_id FROM public.homestays LIMIT 1;
  IF v_homestay_id IS NOT NULL THEN
    -- Seed Rooms RM-101, RM-102, RM-103 if missing
    INSERT INTO public.rooms (homestay_id, name, room_number, category, base_rate_paise, allow_ac_switch, non_ac_rate_paise, max_adults, max_children, is_active)
    SELECT v_homestay_id, 'Room 1', '101', 'AC', 250000, true, 180000, 3, 2, true
    WHERE NOT EXISTS (SELECT 1 FROM public.rooms WHERE homestay_id = v_homestay_id AND room_number = '101');

    INSERT INTO public.rooms (homestay_id, name, room_number, category, base_rate_paise, allow_ac_switch, non_ac_rate_paise, max_adults, max_children, is_active)
    SELECT v_homestay_id, 'Room 2', '102', 'AC', 250000, true, 180000, 3, 2, true
    WHERE NOT EXISTS (SELECT 1 FROM public.rooms WHERE homestay_id = v_homestay_id AND room_number = '102');

    INSERT INTO public.rooms (homestay_id, name, room_number, category, base_rate_paise, allow_ac_switch, non_ac_rate_paise, max_adults, max_children, is_active)
    SELECT v_homestay_id, 'Room 3', '103', 'NON_AC', 180000, false, NULL, 2, 1, true
    WHERE NOT EXISTS (SELECT 1 FROM public.rooms WHERE homestay_id = v_homestay_id AND room_number = '103');

    -- Seed Food & Beverage Catalog Items
    INSERT INTO public.food_menu (homestay_id, item_code, name_en, name_hi, name_mr, category, item_type, unit, price_paise, is_price_editable, search_keywords, is_available, show_on_booking_site)
    VALUES
      (v_homestay_id, 'FD-SLD-S', 'Salad (Small Plate)', 'सलाद (छोटी प्लेट)', 'कोशिंबीर (लहान प्लेट)', 'VEG', 'IN_HOUSE', 'PLATE', 6000, true, 'salad, small, sld, slds, 60', true, true),
      (v_homestay_id, 'FD-SLD-L', 'Salad (Large Plate)', 'सलाद (बड़ी प्लेट)', 'कोशिंबीर (मोठी प्लेट)', 'VEG', 'IN_HOUSE', 'PLATE', 9000, true, 'salad, large, sld, sldl, 90', true, true),
      (v_homestay_id, 'BV-CD-01', 'Cold Drink', 'कोल्ड ड्रिंक', 'कोल्ड ड्रिंक', 'VEG', 'RETAIL', 'BOTTLE', 0, true, 'cold, drink, cd, soda, thanda, bev', true, false)
    ON CONFLICT (homestay_id, item_code) WHERE item_code IS NOT NULL DO NOTHING;
  END IF;
END $$;
