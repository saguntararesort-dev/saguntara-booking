-- 0012_hardened_payments_and_atomic_rpc.sql
-- Hardens public.payments with status, unique Razorpay/webhook constraints, strict RLS, and atomic booking confirmation RPC.

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'CAPTURED'
    CHECK (status IN ('CREATED', 'CAPTURED', 'FAILED', 'REFUNDED')),
  ADD COLUMN IF NOT EXISTS webhook_event_id text,
  ADD COLUMN IF NOT EXISTS razorpay_payment_link_id text,
  ADD COLUMN IF NOT EXISTS utr_reference text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_order_unique
  ON public.payments (razorpay_order_id)
  WHERE razorpay_order_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_payment_unique
  ON public.payments (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_webhook_event_unique
  ON public.payments (webhook_event_id)
  WHERE webhook_event_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_link_unique
  ON public.payments (razorpay_payment_link_id)
  WHERE razorpay_payment_link_id IS NOT NULL;

-- Harden RLS on payments: staff/client inserts cannot mark RAZORPAY_ONLINE as CAPTURED; only service_role can.
DROP POLICY IF EXISTS "payments_staff_insert" ON public.payments;
CREATE POLICY "payments_staff_insert_manual_only"
  ON public.payments FOR INSERT
  WITH CHECK (
    mode IN ('CASH', 'UPI_QR')
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner', 'manager')
    )
  );

-- Atomic RPC to confirm a booking & capture Razorpay payment while enforcing overlap checks
CREATE OR REPLACE FUNCTION public.confirm_razorpay_payment_atomic(
  p_booking_id uuid,
  p_amount_paise integer,
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_razorpay_link_id text,
  p_webhook_event_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_conflict_count integer;
  v_new_advance integer;
  v_new_balance integer;
BEGIN
  -- Lock booking row for atomic update
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Booking not found');
  END IF;

  -- Check if already processed for this payment or webhook event
  IF p_razorpay_payment_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.payments
    WHERE razorpay_payment_id = p_razorpay_payment_id AND status = 'CAPTURED'
  ) THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true);
  END IF;

  -- Verify no overlapping CONFIRMED / CHECKED_IN booking exists for any assigned room
  SELECT COUNT(*) INTO v_conflict_count
  FROM public.booking_rooms br_self
  JOIN public.booking_rooms br_other
    ON br_other.room_id = br_self.room_id
   AND br_other.booking_id <> p_booking_id
   AND br_other.status IN ('CONFIRMED', 'CHECKED_IN')
   AND br_other.check_in_date < br_self.check_out_date
   AND br_other.check_out_date > br_self.check_in_date
  WHERE br_self.booking_id = p_booking_id;

  IF v_conflict_count > 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Room overlap conflict detected');
  END IF;

  -- Upsert or update existing CREATED payment record, or insert new CAPTURED row
  IF p_razorpay_link_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.payments WHERE razorpay_payment_link_id = p_razorpay_link_id
  ) THEN
    UPDATE public.payments
    SET status = 'CAPTURED',
        razorpay_order_id = COALESCE(p_razorpay_order_id, razorpay_order_id),
        razorpay_payment_id = COALESCE(p_razorpay_payment_id, razorpay_payment_id),
        webhook_event_id = COALESCE(p_webhook_event_id, webhook_event_id),
        verified_at = now()
    WHERE razorpay_payment_link_id = p_razorpay_link_id;
  ELSIF p_razorpay_order_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.payments WHERE razorpay_order_id = p_razorpay_order_id
  ) THEN
    UPDATE public.payments
    SET status = 'CAPTURED',
        razorpay_payment_id = COALESCE(p_razorpay_payment_id, razorpay_payment_id),
        webhook_event_id = COALESCE(p_webhook_event_id, webhook_event_id),
        verified_at = now()
    WHERE razorpay_order_id = p_razorpay_order_id;
  ELSE
    INSERT INTO public.payments (
      booking_id,
      payment_type,
      mode,
      status,
      base_amount_paise,
      convenience_fee_paise,
      gross_amount_paise,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_payment_link_id,
      webhook_event_id,
      verified_at,
      notes
    ) VALUES (
      p_booking_id,
      'ADVANCE',
      'RAZORPAY_ONLINE',
      'CAPTURED',
      p_amount_paise,
      0,
      p_amount_paise,
      p_razorpay_order_id,
      p_razorpay_payment_id,
      p_razorpay_link_id,
      p_webhook_event_id,
      now(),
      'Verified via Razorpay webhook'
    );
  END IF;

  v_new_advance := LEAST(
    v_booking.room_total_paise + v_booking.food_total_paise + COALESCE(v_booking.extra_charges_paise, 0),
    v_booking.advance_paid_paise + p_amount_paise
  );
  v_new_balance := GREATEST(
    0,
    (v_booking.room_total_paise + v_booking.food_total_paise + COALESCE(v_booking.extra_charges_paise, 0) - v_booking.discount_paise)
    - v_new_advance
  );

  UPDATE public.bookings
  SET status = CASE WHEN status = 'CHECKED_IN' THEN 'CHECKED_IN' ELSE 'CONFIRMED' END,
      advance_paid_paise = v_new_advance,
      final_balance_paise = v_new_balance,
      razorpay_payment_id = COALESCE(p_razorpay_payment_id, razorpay_payment_id),
      updated_at = now()
  WHERE id = p_booking_id;

  UPDATE public.booking_rooms
  SET status = CASE WHEN status = 'CHECKED_IN' THEN 'CHECKED_IN' ELSE 'CONFIRMED' END
  WHERE booking_id = p_booking_id;

  RETURN jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'advancePaidPaise', v_new_advance,
    'finalBalancePaise', v_new_balance
  );
END;
$$;
