-- =============================================================================
-- TH3EE ATELIER — COUPON REDEMPTION METADATA HOOK & LINK VISIT RPC
-- Migration: 20261127162000_coupon-redemption-hook-and-link-rpc.sql
-- =============================================================================

-- Safe anonymous/authenticated RPC to log a promotional link visit (?coupon=CODE)
-- without exposing whether a private coupon exists or revealing campaign metadata.
CREATE OR REPLACE FUNCTION public.record_coupon_link_visit(
  p_coupon_code text,
  p_visitor_id text DEFAULT NULL,
  p_session_id text DEFAULT NULL,
  p_customer_id uuid DEFAULT NULL,
  p_landing_path text DEFAULT '/'
)
RETURNS void AS $$
DECLARE
  v_clean_code text;
  v_coupon record;
BEGIN
  v_clean_code := upper(trim(COALESCE(p_coupon_code, '')));
  IF v_clean_code = '' THEN
    RETURN;
  END IF;

  SELECT id, campaign_id INTO v_coupon
  FROM public.coupons
  WHERE upper(trim(code)) = v_clean_code
  LIMIT 1;

  INSERT INTO public.coupon_link_visits (
    coupon_code,
    coupon_id,
    campaign_id,
    visitor_id,
    session_id,
    customer_id,
    landing_path,
    visited_at
  )
  VALUES (
    v_clean_code,
    v_coupon.id,
    v_coupon.campaign_id,
    NULLIF(trim(COALESCE(p_visitor_id, '')), ''),
    NULLIF(trim(COALESCE(p_session_id, '')), ''),
    p_customer_id,
    COALESCE(p_landing_path, '/'),
    now()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.record_coupon_link_visit(text, text, text, uuid, text) TO anon, authenticated;

-- Enhance confirm_order_payment to pass attribution & eligible amounts when committing redemptions
-- Supports both single codes and comma-separated stacked codes stored in orders.coupon_code.
CREATE OR REPLACE FUNCTION public.confirm_order_payment(
  p_order_id uuid,
  p_order_number text,
  p_payment_id text,
  p_provider_order_id text,
  p_amount numeric
)
RETURNS boolean AS $$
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
      order_status = 'confirmed',
      delivery_status = 'Order confirmed',
      razorpay_order_id = COALESCE(p_provider_order_id, razorpay_order_id),
      razorpay_payment_id = COALESCE(p_payment_id, razorpay_payment_id),
      updated_at = now()
  WHERE id = v_real_order_id;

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

  IF NOT EXISTS (SELECT 1 FROM public.order_tracking_events WHERE order_id = v_real_order_id AND status = 'order_placed') THEN
    INSERT INTO public.order_tracking_events (order_id, status, title, message, created_at)
    VALUES (v_real_order_id, 'order_placed', 'Order Placed', 'Your order was successfully registered with TH3EE Atelier.', now() - interval '1 second');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.order_tracking_events WHERE order_id = v_real_order_id AND status = 'payment_confirmed') THEN
    INSERT INTO public.order_tracking_events (order_id, status, title, message, created_at)
    VALUES (v_real_order_id, 'payment_confirmed', 'Payment Confirmed', 'Payment verified securely via Razorpay Test Gateway.', now());
  END IF;

  -- Atomic coupon redemption commit with full campaign/influencer attribution
  IF v_order.coupon_code IS NOT NULL AND trim(v_order.coupon_code) != '' THEN
    v_guest_token := NULLIF(trim(COALESCE(v_order.shipping_address->>'_guest_token', '')), '');
    v_attr_source := NULLIF(trim(COALESCE(v_order.shipping_address->>'_coupon_attribution_source', '')), '');
    v_eligible_amt := NULLIF(v_order.shipping_address->>'_coupon_eligible_amount', '')::numeric;
    v_gross_amt := COALESCE(v_order.subtotal, 0) + COALESCE(v_order.shipping_amount, 0);
    v_coupon_meta := v_order.shipping_address->'_coupon_breakdown';

    v_codes := string_to_array(v_order.coupon_code, ',');
    FOREACH v_code IN ARRAY v_codes
    LOOP
      v_code := upper(trim(COALESCE(v_code, '')));
      IF v_code = '' THEN CONTINUE; END IF;

      v_code_discount := COALESCE(v_order.discount_amount, 0);
      IF v_coupon_meta IS NOT NULL AND jsonb_typeof(v_coupon_meta) = 'object' AND (v_coupon_meta ? v_code) THEN
        v_code_discount := COALESCE((v_coupon_meta->v_code->>'discount')::numeric, v_code_discount);
        v_eligible_amt := COALESCE((v_coupon_meta->v_code->>'eligibleAmount')::numeric, v_eligible_amt);
      END IF;

      PERFORM public.commit_coupon_redemption(
        v_real_order_id,
        v_order.order_number,
        v_code,
        v_order.customer_id,
        v_order.customer_email,
        v_code_discount,
        v_guest_token,
        COALESCE(v_eligible_amt, v_order.subtotal, 0),
        v_gross_amt,
        COALESCE(v_order.total_amount, 0),
        v_attr_source
      );
    END LOOP;
  END IF;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.confirm_order_payment(uuid, text, text, text, numeric) TO anon, authenticated;
