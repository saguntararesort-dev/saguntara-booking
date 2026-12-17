-- 0013_capacity_visibility_kyc_and_seed.sql
-- Adds room capacity/extra bed/visibility fields, food_menu show_on_booking_page,
-- police register name_mismatch_warning + verification_status, and complete idempotent seed data.

-- 1. Rooms Table Upgrades
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS base_capacity integer NOT NULL DEFAULT 2 CHECK (base_capacity >= 1),
  ADD COLUMN IF NOT EXISTS max_capacity integer NOT NULL DEFAULT 3 CHECK (max_capacity >= 1),
  ADD COLUMN IF NOT EXISTS extra_bed_allowed boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS extra_bed_rate numeric(10, 2) NOT NULL DEFAULT 500.00 CHECK (extra_bed_rate >= 0),
  ADD COLUMN IF NOT EXISTS show_on_booking_page boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS image_url text;

-- 2. Food & Malvani Menu Table Upgrades
ALTER TABLE public.food_menu
  ADD COLUMN IF NOT EXISTS show_on_booking_page boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS image_url text;

UPDATE public.food_menu
SET show_on_booking_page = show_on_booking_site
WHERE show_on_booking_page IS DISTINCT FROM show_on_booking_site;

-- 3. Police Register / Guest ID Table Upgrades
ALTER TABLE public.guest_kyc_police
  ADD COLUMN IF NOT EXISTS id_holder_name text,
  ADD COLUMN IF NOT EXISTS check_in_date date,
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'PENDING'
    CHECK (verification_status IN ('PENDING', 'VERIFIED', 'FLAGGED')),
  ADD COLUMN IF NOT EXISTS name_mismatch_warning boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.fn_check_kyc_name_mismatch()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_booking_guest text;
  v_booking_checkin date;
BEGIN
  SELECT guest_name, check_in_date
  INTO v_booking_guest, v_booking_checkin
  FROM public.bookings
  WHERE id = NEW.booking_id;

  NEW.id_holder_name := COALESCE(NULLIF(trim(NEW.id_holder_name), ''), NEW.full_name);
  NEW.check_in_date := COALESCE(NEW.check_in_date, v_booking_checkin);

  IF v_booking_guest IS NOT NULL THEN
    NEW.name_mismatch_warning :=
      lower(trim(NEW.id_holder_name)) <> lower(trim(v_booking_guest));
  ELSE
    NEW.name_mismatch_warning := false;
  END IF;

  IF NEW.name_mismatch_warning AND NEW.verification_status = 'PENDING' THEN
    NEW.verification_status := 'FLAGGED';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guest_kyc_name_mismatch ON public.guest_kyc_police;
CREATE TRIGGER trg_guest_kyc_name_mismatch
  BEFORE INSERT OR UPDATE OF booking_id, id_holder_name, full_name
  ON public.guest_kyc_police
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_check_kyc_name_mismatch();

-- 4. Complete Idempotent Seed Data (All Rooms & Malvani Food/Beverage Items)
DO $$
DECLARE
  v_homestay_id uuid;
BEGIN
  SELECT id INTO v_homestay_id FROM public.homestays LIMIT 1;
  IF v_homestay_id IS NULL THEN
    INSERT INTO public.homestays (
      name, slug, address, phone, food_rules_en, food_rules_hi, food_rules_mr
    ) VALUES (
      'Saguntara Beach Homestay',
      'saguntara-beach-homestay',
      'Coastal Konkan, Sindhudurg, Maharashtra',
      '+919876543210',
      'Standard Malvani menu orders require 15 hours advance notice; custom requests require 24 hours.',
      'मानक मालवणी भोजन ऑर्डर के लिए 15 घंटे और कस्टम अनुरोध के लिए 24 घंटे पहले सूचना आवश्यक है।',
      'मानक मालवणी जेवण ऑर्डरसाठी 15 तास आणि खास विनंतीसाठी 24 तास आधी कळवणे आवश्यक आहे.'
    )
    RETURNING id INTO v_homestay_id;
  END IF;

  -- Rooms: RM-101, RM-102, RM-103
  INSERT INTO public.rooms (
    homestay_id, item_code, name, room_number, category, room_category, default_ac_mode,
    base_rate_paise, allow_ac_switch, non_ac_rate_paise, base_capacity, max_capacity,
    extra_bed_allowed, extra_bed_rate, extra_adult_rate_paise, max_adults, max_children,
    search_keywords, show_on_booking_page, is_active
  ) VALUES
    (v_homestay_id, 'RM-101', 'Room 1', '101', 'AC', 'Standard', 'AC', 180000, true, 120000, 2, 3, true, 500.00, 50000, 3, 2, 'room1, r1, 101, stay', true, true),
    (v_homestay_id, 'RM-102', 'Room 2', '102', 'AC', 'Deluxe', 'AC', 220000, true, 150000, 2, 3, true, 500.00, 50000, 3, 2, 'room2, r2, 102, stay', true, true),
    (v_homestay_id, 'RM-103', 'Room 3', '103', 'AC', 'Family', 'AC', 280000, true, 200000, 2, 4, true, 500.00, 50000, 4, 2, 'room3, r3, 103, stay', true, true)
  ON CONFLICT (homestay_id, item_code) WHERE item_code IS NOT NULL DO UPDATE SET
    room_category = EXCLUDED.room_category,
    base_capacity = EXCLUDED.base_capacity,
    max_capacity = EXCLUDED.max_capacity,
    extra_bed_allowed = EXCLUDED.extra_bed_allowed,
    extra_bed_rate = EXCLUDED.extra_bed_rate,
    show_on_booking_page = COALESCE(public.rooms.show_on_booking_page, EXCLUDED.show_on_booking_page);

  -- Food & Beverages: all 8 standard items
  INSERT INTO public.food_menu (
    homestay_id, item_code, name_en, name_hi, name_mr, category, item_type, cuisine_type,
    sub_category, unit, pieces_or_portion, price_paise, is_price_editable, manual_price_on_bill,
    search_keywords, is_available, show_on_booking_site, show_on_booking_page
  ) VALUES
    (v_homestay_id, 'FD-SLD-S', 'Salad (Small Plate)', 'सलाद (छोटी प्लेट)', 'कोशिंबीर (लहान प्लेट)', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Sides', 'PLATE', 'Small Plate', 6000, true, false, 'salad, small, sld, slds, 60', true, true, true),
    (v_homestay_id, 'FD-SLD-L', 'Salad (Large Plate)', 'सलाद (बड़ी प्लेट)', 'कोशिंबीर (मोठी प्लेट)', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Sides', 'PLATE', 'Large Plate', 9000, true, false, 'salad, large, sld, sldl, 90', true, true, true),
    (v_homestay_id, 'BV-CD-01', 'Cold Drink', 'कोल्ड ड्रिंक', 'कोल्ड ड्रिंक', 'VEG', 'RETAIL', 'BEVERAGE', 'Drinks', 'BOTTLE', '1 Bottle', 0, true, true, 'cold, drink, cd, soda, thanda, bev', true, false, false),
    (v_homestay_id, 'BV-WTR-01', 'Mineral Water (1L)', 'मिनरल वाटर (1L)', 'मिनरल वॉटर (1L)', 'VEG', 'RETAIL', 'BEVERAGE', 'Drinks', 'BOTTLE', '1L Bottle', 2000, true, false, 'water, pani, bisleri, wtr', true, true, true),
    (v_homestay_id, 'BV-SLK-01', 'Solkadhi', 'सोलकढ़ी', 'सोलकढी', 'VEG', 'IN_HOUSE', 'BEVERAGE', 'Drinks', 'GLASS', '1 Glass', 4000, true, false, 'solkadhi, sol, kokum, malvani', true, true, true),
    (v_homestay_id, 'FD-VTH-01', 'Malvani Veg Thali', 'मालवणी वेज थाली', 'मालवणी व्हेज थाळी', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Thali', 'THALI', 'Full Thali', 18000, true, false, 'veg, thali, vth, malvani', true, true, true),
    (v_homestay_id, 'FD-CTH-01', 'Malvani Chicken Thali', 'मालवणी चिकन थाली', 'मालवणी चिकन थाळी', 'CHICKEN', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Thali', 'THALI', 'Full Thali', 28000, true, false, 'chicken, kombdi, vade, thali, cth', true, true, true),
    (v_homestay_id, 'FD-STH-01', 'Surmai Fish Thali', 'सुरमई फिश थाली', 'सुरमई फिश थाळी', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Thali', 'THALI', 'Full Thali', 45000, true, false, 'surmai, fish, thali, sth', true, true, true)
  ON CONFLICT (homestay_id, item_code) WHERE item_code IS NOT NULL DO NOTHING;
END $$;
