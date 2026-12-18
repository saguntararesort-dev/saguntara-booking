-- 0015_seed_additional_menu_items.sql
-- Adds 'CUP' to food_menu_unit_check and upserts all 24 additionalMenuItems on (homestay_id, item_code) without modifying existing items.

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
    CHECK (unit IN ('PLATE', 'BOTTLE', 'CAN', 'PIECE', 'PACK', 'KG', 'LITER', 'GLASS', 'THALI', 'NIGHT', 'CUP'));
END $$;

DO $$
DECLARE
  v_homestay_id uuid;
BEGIN
  SELECT id INTO v_homestay_id FROM public.homestays LIMIT 1;
  IF v_homestay_id IS NOT NULL THEN
    INSERT INTO public.food_menu (
      homestay_id, item_code, name_en, name_hi, name_mr, category, item_type, cuisine_type,
      sub_category, unit, pieces_or_portion, price_paise, is_price_editable, manual_price_on_bill,
      search_keywords, is_available, show_on_booking_site, show_on_booking_page
    ) VALUES
      -- MALVANI SEAFOOD & NON-VEG THALIS / STARTERS
      (v_homestay_id, 'FD-PTH-01', 'Pomfret Fish Thali', 'पोमफ्रेट फिश थाली', 'पापलेट फिश थाळी', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Thali', 'THALI', 'Full Thali', 48000, true, false, 'pomfret, paplet, fish, thali, pth, malvani', true, true, true),
      (v_homestay_id, 'FD-BTH-01', 'Bangda Fish Thali', 'बांगड़ा फिश थाली', 'बांगडा फिश थाळी', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Thali', 'THALI', 'Full Thali', 28000, true, false, 'bangda, mackerel, fish, thali, bth', true, true, true),
      (v_homestay_id, 'FD-PRW-01', 'Prawns Fish Thali', 'प्रॉन्स फिश थाली', 'कोळंबी फिश थाळी', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Thali', 'THALI', 'Full Thali', 42000, true, false, 'prawns, kolambi, fish, thali, prw', true, true, true),
      (v_homestay_id, 'FD-SFY-01', 'Surmai Fry (Extra)', 'सुरमई फ्राई (एक्स्ट्रा)', 'सुरमई फ्राय (एक्स्ट्रा)', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Starters', 'PLATE', '1 Plate', 32000, true, false, 'surmai, fry, fish, starter, sfy', true, false, false),
      (v_homestay_id, 'FD-PFY-01', 'Pomfret Fry (Extra)', 'पोमफ्रेट फ्राई (एक्स्ट्रा)', 'पापलेट फ्राय (एक्स्ट्रा)', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Starters', 'PLATE', '1 Plate', 35000, true, false, 'pomfret, paplet, fry, fish, pfy', true, false, false),
      (v_homestay_id, 'FD-BFY-01', 'Bangda Fry (Extra)', 'बांगड़ा फ्राई (एक्स्ट्रा)', 'बांगडा फ्राय (एक्स्ट्रा)', 'FISH', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Starters', 'PLATE', '1 Plate', 15000, true, false, 'bangda, fry, fish, bfy', true, false, false),
      (v_homestay_id, 'FD-CSK-01', 'Malvani Chicken Sukka', 'मालवणी चिकन सुक्का', 'मालवणी चिकन सुक्का', 'CHICKEN', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Starters', 'PLATE', '1 Plate', 22000, true, false, 'chicken, sukka, malvani, starter, csk', true, false, false),
      (v_homestay_id, 'FD-OML-01', 'Masala Omelette (2 Eggs)', 'मसाला ऑमलेट (2 अंडे)', 'मसाला ऑम्लेट (2 अंडी)', 'CHICKEN', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Breakfast', 'PLATE', '1 Plate', 7000, true, false, 'omelette, egg, breakfast, oml', true, false, false),

      -- KONKAN BREAKFAST & EXTRAS (VEG)
      (v_homestay_id, 'FD-GHV-01', 'Ghavane Chutney', 'घावणे चटणी', 'घावणे चटणी', 'MALVANI_NASHTA', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Breakfast', 'PLATE', '1 Plate', 6000, true, false, 'ghavane, chutney, breakfast, konkan, ghv', true, true, true),
      (v_homestay_id, 'FD-AMB-01', 'Amboli Chutney', 'आंबोळी चटणी', 'आंबोळी चटणी', 'MALVANI_NASHTA', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Breakfast', 'PLATE', '1 Plate', 7000, true, false, 'amboli, chutney, breakfast, amb', true, true, true),
      (v_homestay_id, 'FD-POH-01', 'Kande Pohe', 'कांदे पोहे', 'कांदे पोहे', 'MALVANI_NASHTA', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Breakfast', 'PLATE', '1 Plate', 4000, true, false, 'pohe, kande, breakfast, poh', true, true, true),
      (v_homestay_id, 'FD-UPM-01', 'Upma', 'उपमा', 'उपमा', 'MALVANI_NASHTA', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Breakfast', 'PLATE', '1 Plate', 5000, true, false, 'upma, breakfast, upm', true, false, false),
      (v_homestay_id, 'FD-MDK-01', 'Ukadiche Modak', 'उकडीचे मोदक', 'उकडीचे मोदक', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Sides', 'PIECE', '1 Piece', 3500, true, false, 'modak, ukadiche, sweet, konkan, mdk', true, true, true),
      (v_homestay_id, 'FD-CHP-01', 'Extra Chapati', 'एक्स्ट्रा चपाती', 'एक्स्ट्रा चपाती', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Sides', 'PIECE', '1 Piece', 1500, true, false, 'chapati, roti, extra, chp', true, false, false),
      (v_homestay_id, 'FD-VAD-01', 'Kombdi Vade (Extra)', 'कोंबडी वडे (एक्स्ट्रा)', 'कोंबडी वडे (एक्स्ट्रा)', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Sides', 'PLATE', '1 Plate', 6000, true, false, 'vade, kombdi, extra, vad', true, false, false),
      (v_homestay_id, 'FD-RIC-01', 'Extra Steamed Rice', 'एक्स्ट्रा स्टीम्ड राइस', 'एक्स्ट्रा भात', 'VEG', 'IN_HOUSE', 'MALVANI_AUTHENTIC', 'Sides', 'PLATE', '1 Plate', 6000, true, false, 'rice, bhat, steamed, extra, ric', true, false, false),
      (v_homestay_id, 'FD-MAG-01', 'Masala Maggi', 'मसाला मैगी', 'मसाला मॅगी', 'VEG', 'IN_HOUSE', 'INDIAN', 'Sides', 'PLATE', '1 Plate', 6000, true, false, 'maggi, noodles, snacks, mag', true, false, false),

      -- BEVERAGES
      (v_homestay_id, 'BV-SOL-01', 'Solkadhi', 'सोलकढ़ी', 'सोलकढी', 'VEG', 'IN_HOUSE', 'BEVERAGE', 'Drinks', 'GLASS', '1 Glass', 4000, true, false, 'solkadhi, kokum, drink, malvani, sol', true, true, true),
      (v_homestay_id, 'BV-KOK-01', 'Kokum Sharbat', 'कोकम शरबत', 'कोकम सरबत', 'VEG', 'IN_HOUSE', 'BEVERAGE', 'Drinks', 'GLASS', '1 Glass', 4000, true, false, 'kokum, sharbat, drink, juice, kok', true, true, true),
      (v_homestay_id, 'BV-TEA-01', 'Special Chai / Tea', 'स्पेशल चाय', 'स्पेशल चहा', 'VEG', 'IN_HOUSE', 'BEVERAGE', 'Drinks', 'CUP', '1 Cup', 2000, true, false, 'tea, chai, hot, beverage', true, false, false),
      (v_homestay_id, 'BV-COF-01', 'Hot Coffee', 'हॉट कॉफी', 'गरम कॉफी', 'VEG', 'IN_HOUSE', 'BEVERAGE', 'Drinks', 'CUP', '1 Cup', 3500, true, false, 'coffee, hot, beverage, cof', true, false, false),
      (v_homestay_id, 'BV-WAT-01', 'Mineral Water (1L)', 'मिनरल वाटर (1L)', 'मिनरल वॉटर (1L)', 'VEG', 'RETAIL', 'BEVERAGE', 'Drinks', 'BOTTLE', '1L Bottle', 2000, true, false, 'water, bisleri, bottle, wat', true, false, false),
      (v_homestay_id, 'BV-CLD-01', 'Cold Drink', 'कोल्ड ड्रिंक', 'कोल्ड ड्रिंक', 'VEG', 'RETAIL', 'BEVERAGE', 'Drinks', 'BOTTLE', '1 Bottle', 4000, true, false, 'cold drink, soda, soft drink, cld', true, false, false),

      -- ADD-ONS
      (v_homestay_id, 'AD-BED-01', 'Extra Bed / Mattress', 'एक्स्ट्रा बेड / गद्दा', 'एक्स्ट्रा बेड / गादी', 'VEG', 'IN_HOUSE', 'OTHER', 'Sides', 'NIGHT', '1 Night', 50000, true, false, 'extra bed, mattress, addon, bed', true, true, true)
    ON CONFLICT (homestay_id, item_code) WHERE item_code IS NOT NULL DO NOTHING;
  END IF;
END $$;
