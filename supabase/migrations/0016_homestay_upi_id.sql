-- 0016_homestay_upi_id.sql
-- Adds configurable UPI ID & Payee Name to homestays for dynamic bill QR codes.

ALTER TABLE public.homestays
  ADD COLUMN IF NOT EXISTS upi_id text,
  ADD COLUMN IF NOT EXISTS upi_payee_name text DEFAULT 'Saguntara Beach Homestay';

UPDATE public.homestays
SET
  upi_id = COALESCE(upi_id, 'abhivengurlekar3357@okicici'),
  upi_payee_name = COALESCE(upi_payee_name, 'Saguntara Beach Homestay');
