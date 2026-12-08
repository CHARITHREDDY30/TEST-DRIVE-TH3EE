-- =============================================================================
-- TH3EE — HARDEN confirm_order_payment FOR LIVE RAZORPAY & IDEMPOTENCY
-- 1. Updates tracking message from "Razorpay Test Gateway" to "Razorpay".
-- 2. Prevents duplicate public.payments rows when verify-payment + webhook both fire.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.confirm_order_payment(
  p_order_id uuid,
  p_order_number text,
  p_payment_id text,
  p_provider_order_id text,
  p_amount numeric
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_real_order_id uuid;
  v_order record;
  v_guest_token text;
  v_attr_source text;
  v_eligible_amt numeric;
  v_gross_amt numeric;
  v_code text;
  v_codes text[];
  v_code_discount numeric;
  v_coupon_meta jsonb;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id OR order_number = p_order_number
  LIMIT 1;

  IF v_order IS NULL THEN
    RETURN false;
  END IF;

  v_real_order_id := v_order.id;

  UPDATE public.orders
  SET payment_status = 'paid',
      order_status = CASE WHEN order_status = 'pending' THEN 'confirmed' ELSE order_status END,
      delivery_status = COALESCE(NULLIF(delivery_status, ''), 'Order confirmed'),
      razorpay_order_id = COALESCE(p_provider_order_id, razorpay_order_id),
      razorpay_payment_id = COALESCE(p_payment_id, razorpay_payment_id),
      updated_at = now()
  WHERE id = v_real_order_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.payments
    WHERE (p_payment_id IS NOT NULL AND provider_payment_id = p_payment_id)
       OR (order_id = v_real_order_id AND status = 'paid')
  ) THEN
    INSERT INTO public.payments (
      order_id,
      provider,
      provider_order_id,
      provider_payment_id,
      amount,
      currency,
      status,
      verified_at,
      verification_notes,
      created_at,
      updated_at
    )
    VALUES (
      v_real_order_id,
      'razorpay',
      p_provider_order_id,
      p_payment_id,
      COALESCE(p_amount, 0),
      'INR',
      'paid',
      now(),
      'Verified payment confirmation',
      now(),
      now()
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.order_tracking_events WHERE order_id = v_real_order_id AND status = 'order_placed') THEN
    INSERT INTO public.order_tracking_events (order_id, status, title, message, created_at)
    VALUES (v_real_order_id, 'order_placed', 'Order Placed', 'Your order was successfully registered with TH3EE Atelier.', now() - interval '1 second');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.order_tracking_events WHERE order_id = v_real_order_id AND status = 'payment_confirmed') THEN
    INSERT INTO public.order_tracking_events (order_id, status, title, message, created_at)
    VALUES (v_real_order_id, 'payment_confirmed', 'Payment Confirmed', 'Payment verified securely via Razorpay.', now());
  END IF;

  -- Atomic coupon redemption commit with full campaign/influencer attribution
  IF v_order.coupon_code IS NOT NULL AND trim(v_order.coupon_code) != '' THEN
    v_guest_token := NULLIF(trim(COALESCE(v_order.shipping_address->>'_guest_token', '')), '');
    v_attr_source := NULLIF(trim(COALESCE(v_order.shipping_address->>'_coupon_attribution_source', '')), '');
    v_eligible_amt := NULLIF(v_order.shipping_address->>'_coupon_eligible_amount', '')::numeric;
    v_gross_amt := COALESCE(v_order.subtotal, 0) + COALESCE(v_order.shipping_amount, 0);
    v_coupon_meta := v_order.shipping_address->'_coupon_breakdown';

    v_codes := string_to_array(replace(v_order.coupon_code, '+', ','), ',');
    FOREACH v_code IN ARRAY v_codes
    LOOP
      v_code := upper(trim(v_code));
      IF v_code <> '' THEN
        v_code_discount := COALESCE(
          (v_coupon_meta->v_code->>'discount')::numeric,
          CASE WHEN array_length(v_codes, 1) = 1 THEN COALESCE(v_order.discount_amount, 0) ELSE 0 END
        );
        PERFORM public.commit_coupon_redemption(
          v_real_order_id,
          v_order.order_number,
          v_code,
          v_order.customer_id,
          v_order.customer_email,
          v_code_discount,
          v_guest_token,
          COALESCE((v_coupon_meta->v_code->>'eligibleAmount')::numeric, v_eligible_amt, v_order.subtotal),
          v_gross_amt,
          COALESCE(v_order.total_amount, 0),
          v_attr_source
        );
      END IF;
    END LOOP;
  END IF;

  RETURN true;
END;
$$;
