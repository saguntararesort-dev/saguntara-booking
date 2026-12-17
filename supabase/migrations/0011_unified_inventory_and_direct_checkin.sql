-- 0011_unified_inventory_and_direct_checkin.sql
-- Adds unified catalog fields to rooms & food_menu, expands unit options, and seeds standard Rooms & Malvani/Beverage catalog.

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS item_code text,
  ADD COLUMN IF NOT EXISTS room_category text NOT NULL DEFAULT 'Standard'
    CHECK (room_category IN ('Standard', 'Deluxe', 'Family', 'Cottage')),
  ADD COLUMN IF NOT EXISTS default_ac_mode text NOT NULL DEFAULT 'AC'
    CHECK (default_ac_mode IN ('AC', 'NON_AC')),
  ADD COLUMN IF NOT EXISTS search_keywords text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_item_code_unique
  ON public.rooms (homestay_id, item_code)
  WHERE item_code IS NOT NULL;

ALTER TABLE public.food_menu
  ADD COLUMN IF NOT EXISTS pieces_or_portion text,
  ADD COLUMN IF NOT EXISTS manual_price_on_bill boolean NOT NULL DEFAULT false;

-- Safely expand food_menu.unit check constraint to include GLASS, THALI, NIGHT
DO $$
DECLARE
  v_constraint_name text;
BEGIN
  SELECT conname INTO v_constraint_name
  FROM pg_constraint
  WHERE conrelid = 'public.food_menu'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%unit%';

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.food_menu DROP CONSTRAINT %I', v_constraint_name);
  END IF;

  ALTER TABLE public.food_menu
    ADD CONSTRAINT food_menu_unit_check
    CHECK (unit IN ('PLATE', 'BOTTLE', 'CAN', 'PIECE', 'PACK', 'KG', 'LITER', 'GLASS', 'THALI', 'NIGHT'));
END $$;

-- Seed / Backfill unified catalog records for the default homestay
DO $$
DECLARE
  v_homestay_id uuid;
BEGIN
  SELECT id INTO v_homestay_id FROM public.homestays LIMIT 1;
  IF v_homestay_id IS NOT NULL THEN
    -- Ensure RM-101, RM-102, RM-103 have item_code, room_category, search_keywords
    UPDATE public.rooms
    SET item_code = COALESCE(item_code, 'RM-101'),
        room_category = COALESCE(room_category, 'Standard'),
        search_keywords = COALESCE(search_keywords, 'room1, r1, 101, stay')
    WHERE homestay_id = v_homestay_id AND room_number = '101';

    INSERT INTO public.rooms (homestay_id, item_code, name, room_number, category, room_category, default_ac_mode, base_rate_paise, allow_ac_switch, non_ac_rate_paise, max_adults, max_children, search_keywords, is_active)
    SELECT v_homestay_id, 'RM-101', 'Room 1', '101', 'AC', 'Standard', 'AC', 180000, true, 120000, 3, 2, 'room1, r1, 101, stay', true
    WHERE NOT EXISTS (SELECT 1 FROM public.rooms WHERE homestay_id = v_homestay_id AND room_number = '101');

    UPDATE public.rooms
    SET item_code = COALESCE(item_code, 'RM-102'),
        room_category = COALESCE(room_category, 'Deluxe'),
        search_keywords = COALESCE(search_keywords, 'room2, r2, 102, stay')
    WHERE homestay_id = v_homestay_id AND room_number = '102';

    INSERT INTO public.rooms (homestay_id, item_code, name, room_number, category, room_category, default_ac_mode, base_rate_paise, allow_ac_switch, non_ac_rate_paise, max_adults, max_children, search_keywords, is_active)
    SELECT v_homestay_id, 'RM-102', 'Room 2', '102', 'AC', 'Deluxe', 'AC', 220000, true, 150000, 3, 2, 'room2, r2, 102, stay', true
    WHERE NOT EXISTS (SELECT 1 FROM public.rooms WHERE homestay_id = v_homestay_id AND room_number = '102');

    UPDATE public.rooms
    SET item_code = COALESCE(item_code, 'RM-103'),
        room_category = COALESCE(room_category, 'Family'),
        search_keywords = COALESCE(search_keywords, 'room3, r3, 103, stay')
    WHERE homestay_id = v_homestay_id AND room_number = '103';

    INSERT INTO public.rooms (homestay_id, item_code, name, room_number, category, room_category, default_ac_mode, base_rate_paise, allow_ac_switch, non_ac_rate_paise, max_adults, max_children, search_keywords, is_active)
    SELECT v_homestay_id, 'RM-103', 'Room 3', '103', 'AC', 'Family', 'AC', 280000, true, 200000, 4, 2, 'room3, r3, 103, stay', true
    WHERE NOT EXISTS (SELECT 1 FROM public.rooms WHERE homestay_id = v_homestay_id AND room_number = '103');

    -- Seed Food & Beverages
    INSERT INTO public.food_menu (homestay_id, item_code, name_en, name_hi, name_mr, category, item_type, cuisine_type, unit, pieces_or_portion, price_paise, is_price_editable, manual_price_on_bill, search_keywords, is_available, show_on_booking_site)
    VALUES
      (v_homestay_id, 'FD-SLD-S', 'Salad (Small Plate)', 'सलाद (छोटी प्लेट)', 'कोशिंबीर (लहान प्लेट)', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'PLATE', 'Small Plate', 6000, true, false, 'salad, small, sld, slds, 60', true, true),
      (v_homestay_id, 'FD-SLD-L', 'Salad (Large Plate)', 'सलाद (बड़ी प्लेट)', 'कोशिंबीर (मोठी प्लेट)', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'PLATE', 'Large Plate', 9000, true, false, 'salad, large, sld, sldl, 90', true, true),
      (v_homestay_id, 'BV-CD-01', 'Cold Drink', 'कोल्ड ड्रिंक', 'कोल्ड ड्रिंक', 'VEG', 'RETAIL', 'BEVERAGE', 'BOTTLE', '1 Bottle', 0, true, true, 'cold, drink, cd, soda, thanda, bev', true, false),
      (v_homestay_id, 'BV-WTR-01', 'Mineral Water (1L)', 'मिनरल वाटर (1L)', 'मिनरल वॉटर (1L)', 'VEG', 'RETAIL', 'BEVERAGE', 'BOTTLE', '1L Bottle', 2000, true, false, 'water, pani, bisleri, wtr', true, true),
      (v_homestay_id, 'BV-SLK-01', 'Solkadhi', 'सोलकढ़ी', 'सोलकढी', 'VEG', 'IN_HOUSE', 'BEVERAGE', 'GLASS', '1 Glass', 4000, true, false, 'solkadhi, sol, kokum, malvani', true, true),
      (v_homestay_id, 'FD-VTH-01', 'Malvani Veg Thali', 'मालवणी वेज थाली', 'मालवणी व्हेज थाळी', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'THALI', 'Full Thali', 18000, true, false, 'veg, thali, vth, malvani', true, true),
      (v_homestay_id, 'FD-CTH-01', 'Malvani Chicken Thali', 'मालवणी चिकन थाली', 'मालवणी चिकन थाळी', 'CHICKEN', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'THALI', 'Full Thali', 28000, true, false, 'chicken, kombdi, vade, thali, cth', true, true),
      (v_homestay_id, 'FD-STH-01', 'Surmai Fish Thali', 'सुरमई फिश थाली', 'सुरमई फिश थाळी', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'THALI', 'Full Thali', 45000, true, false, 'surmai, fish, thali, sth', true, true)
    ON CONFLICT (homestay_id, item_code) WHERE item_code IS NOT NULL DO NOTHING;
  END IF;
END $$;
