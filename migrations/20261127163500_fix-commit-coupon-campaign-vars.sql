-- Fix PL/pgSQL unassigned record error when v_coupon.campaign_id IS NULL inside commit_coupon_redemption
CREATE OR REPLACE FUNCTION public.commit_coupon_redemption(
  p_order_id uuid,
  p_order_number text,
  p_coupon_code text,
  p_customer_id uuid,
  p_customer_email text,
  p_discount_amount numeric,
  p_guest_identifier text DEFAULT NULL,
  p_eligible_amount numeric DEFAULT NULL,
  p_order_gross_amount numeric DEFAULT NULL,
  p_order_final_amount numeric DEFAULT NULL,
  p_attribution_source text DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_coupon record;
  v_influencer_name text := NULL;
  v_affiliate_id text := NULL;
  v_order record;
  v_clean_code text;
  v_clean_email text;
  v_clean_guest text;
  v_existing record;
  v_customer_used integer := 0;
BEGIN
  v_clean_code := upper(trim(COALESCE(p_coupon_code, '')));
  v_clean_email := lower(trim(COALESCE(p_customer_email, '')));
  v_clean_guest := trim(COALESCE(p_guest_identifier, ''));

  IF v_clean_code = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'No coupon code provided');
  END IF;

  -- Row-level lock on coupon prevents concurrent race conditions on last available use
  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE upper(trim(code)) = v_clean_code
  FOR UPDATE;

  IF v_coupon IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Coupon not found');
  END IF;

  -- Idempotency check for this order
  SELECT * INTO v_existing
  FROM public.coupon_redemptions
  WHERE order_id = p_order_id AND coupon_id = v_coupon.id
  LIMIT 1;

  IF v_existing IS NOT NULL AND v_existing.status = 'completed' THEN
    RETURN jsonb_build_object('success', true, 'already_committed', true, 'redemption_id', v_existing.id);
  END IF;

  -- Enforce total usage limit under lock
  IF v_coupon.usage_limit IS NOT NULL AND COALESCE(v_coupon.usage_count, 0) >= v_coupon.usage_limit THEN
    RETURN jsonb_build_object('success', false, 'error', 'This coupon has reached its maximum usage limit.');
  END IF;

  -- Enforce per-customer limit under lock
  IF v_coupon.maximum_usage_per_customer IS NOT NULL AND v_coupon.maximum_usage_per_customer > 0 THEN
    IF p_customer_id IS NOT NULL OR v_clean_email <> '' OR v_clean_guest <> '' THEN
      SELECT COUNT(*) INTO v_customer_used
      FROM public.coupon_redemptions r
      WHERE r.coupon_id = v_coupon.id
        AND r.status = 'completed'
        AND (
          (p_customer_id IS NOT NULL AND r.customer_id = p_customer_id)
          OR (v_clean_email <> '' AND lower(trim(COALESCE(r.customer_email, ''))) = v_clean_email)
          OR (v_clean_guest <> '' AND r.guest_identifier = v_clean_guest)
        );

      IF v_customer_used >= v_coupon.maximum_usage_per_customer THEN
        RETURN jsonb_build_object('success', false, 'error', 'You''ve already used this coupon on your account.');
      END IF;
    END IF;
  END IF;

  IF v_coupon.campaign_id IS NOT NULL THEN
    SELECT mc.influencer_name, mc.affiliate_id
    INTO v_influencer_name, v_affiliate_id
    FROM public.marketing_campaigns mc
    WHERE mc.id = v_coupon.campaign_id
    LIMIT 1;
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id LIMIT 1;

  INSERT INTO public.coupon_redemptions (
    coupon_id,
    coupon_code,
    customer_id,
    customer_email,
    guest_identifier,
    order_id,
    order_number,
    campaign_id,
    influencer_name,
    affiliate_id,
    discount_amount,
    eligible_amount,
    order_gross_amount,
    order_final_amount,
    attribution_source,
    status,
    redeemed_at
  )
  VALUES (
    v_coupon.id,
    v_clean_code,
    p_customer_id,
    NULLIF(v_clean_email, ''),
    NULLIF(v_clean_guest, ''),
    p_order_id,
    p_order_number,
    v_coupon.campaign_id,
    v_influencer_name,
    v_affiliate_id,
    COALESCE(p_discount_amount, 0),
    COALESCE(p_eligible_amount, v_order.subtotal, 0),
    COALESCE(p_order_gross_amount, COALESCE(v_order.subtotal, 0) + COALESCE(v_order.shipping_amount, 0)),
    COALESCE(p_order_final_amount, v_order.total_amount, 0),
    COALESCE(p_attribution_source, CASE WHEN v_coupon.visibility = 'private' THEN 'manual_or_link' ELSE 'checkout' END),
    'completed',
    now()
  )
  ON CONFLICT (order_id, coupon_id) DO UPDATE
  SET status = 'completed',
      discount_amount = EXCLUDED.discount_amount,
      eligible_amount = EXCLUDED.eligible_amount,
      order_gross_amount = EXCLUDED.order_gross_amount,
      order_final_amount = EXCLUDED.order_final_amount,
      updated_at = now();

  UPDATE public.coupons
  SET usage_count = COALESCE(usage_count, 0) + 1,
      updated_at = now()
  WHERE id = v_coupon.id;

  RETURN jsonb_build_object('success', true, 'committed', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.commit_coupon_redemption(uuid, text, text, uuid, text, numeric, text, numeric, numeric, numeric, text) TO anon, authenticated;
