-- Ensure record_coupon_link_visit handles unknown promotional codes safely without unassigned record errors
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
  v_coupon_id uuid := NULL;
  v_campaign_id uuid := NULL;
BEGIN
  v_clean_code := upper(trim(COALESCE(p_coupon_code, '')));
  IF v_clean_code = '' THEN
    RETURN;
  END IF;

  SELECT id, campaign_id INTO v_coupon_id, v_campaign_id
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
    v_coupon_id,
    v_campaign_id,
    NULLIF(trim(COALESCE(p_visitor_id, '')), ''),
    NULLIF(trim(COALESCE(p_session_id, '')), ''),
    p_customer_id,
    COALESCE(p_landing_path, '/'),
    now()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.record_coupon_link_visit(text, text, text, uuid, text) TO anon, authenticated;
