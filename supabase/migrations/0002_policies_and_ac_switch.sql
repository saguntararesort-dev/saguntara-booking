-- ============================================================================
-- Migration 0002: Room AC/Non-AC Switch Pricing & Editable Homestay Policies
-- ============================================================================

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS allow_ac_switch boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS non_ac_rate_paise integer CHECK (non_ac_rate_paise IS NULL OR non_ac_rate_paise > 0);

ALTER TABLE public.homestays
  ADD COLUMN IF NOT EXISTS booking_policy text NOT NULL DEFAULT 'A 50% advance payment confirms your room immediately. Remaining 50% and food charges are payable at check-in/check-out.',
  ADD COLUMN IF NOT EXISTS cancellation_policy text NOT NULL DEFAULT '7+ days before check-in: 100% advance refund. 3-6 days: 50% refund or free reschedule. Under 72 hours: non-refundable.',
  ADD COLUMN IF NOT EXISTS terms_text text NOT NULL DEFAULT 'Valid government photo ID is mandatory at check-in. Quiet hours begin at 10:30 PM.';
