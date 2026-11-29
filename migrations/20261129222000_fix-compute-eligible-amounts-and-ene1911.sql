-- =============================================================================
-- TH3EE ATELIER — FIX COUPON ALGORITHM (p.sku BUG & ENE1911 RESTRICTION)
-- Migration: 20261129222000_fix-compute-eligible-amounts-and-ene1911.sql
--
-- Fixes:
-- 1. compute_coupon_eligible_amounts referenced p.sku, which does not exist on
--    public.products (causing a runtime SQL error whenever p_items was non-empty).
--    Also resets v_prod := NULL on every loop iteration.
-- 2. Re-attaches the ENE product to ENE1911 if ENE1911 is set to 'products'
--    with 0 restrictions (caused by frontend legacy_id vs UUID mismatch).
-- =============================================================================

DROP FUNCTION IF EXISTS public.compute_coupon_eligible_amounts(uuid, text, jsonb, numeric);

CREATE OR REPLACE FUNCTION public.compute_coupon_eligible_amounts(
  p_coupon_id uuid,
  p_applicability_type text,
  p_items jsonb DEFAULT '[]'::jsonb,
  p_fallback_subtotal numeric DEFAULT 0
)
RETURNS TABLE (
  cart_subtotal numeric,
  eligible_subtotal numeric,
  matched_items_count integer,
  config_error boolean
) AS $$
DECLARE
  v_item jsonb;
  v_prod record;
  v_qty integer;
  v_unit_price numeric;
  v_line_total numeric;
  v_cart_total numeric := 0;
  v_elig_total numeric := 0;
  v_matched integer := 0;
  v_is_eligible boolean;
  v_raw_pid text;
  v_raw_sku text;
  v_has_restrictions boolean := false;
BEGIN
  -- Check if 'products'/'categories' type actually has any restrictions configured
  IF p_applicability_type = 'products' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.coupon_product_restrictions cpr WHERE cpr.coupon_id = p_coupon_id
    ) INTO v_has_restrictions;
  ELSIF p_applicability_type = 'categories' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.coupon_category_restrictions ccr WHERE ccr.coupon_id = p_coupon_id
    ) INTO v_has_restrictions;
  ELSE
    v_has_restrictions := true; -- 'all' is always valid
  END IF;

  -- Configuration error: specific restriction type but no restrictions saved
  IF p_applicability_type IN ('products', 'categories') AND NOT v_has_restrictions THEN
    v_cart_total := GREATEST(0, COALESCE(p_fallback_subtotal, 0));
    RETURN QUERY SELECT v_cart_total, 0::numeric, 0, true;
    RETURN;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    v_cart_total := GREATEST(0, COALESCE(p_fallback_subtotal, 0));
    IF p_applicability_type = 'all' THEN
      RETURN QUERY SELECT v_cart_total, v_cart_total, 0, false;
    ELSE
      RETURN QUERY SELECT v_cart_total, 0::numeric, 0, false;
    END IF;
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1));
    v_raw_pid := trim(COALESCE(v_item->>'product_id', v_item->>'productId', v_item->>'id', ''));
    v_raw_sku := trim(COALESCE(v_item->>'sku', ''));
    v_prod := NULL;

    -- Resolve product from DB by UUID id, legacy_id, or slug (public.products has no sku column)
    IF v_raw_pid <> '' OR v_raw_sku <> '' THEN
      SELECT p.id, p.selling_price, p.category_id, p.category, p.subcategory, p.universe_id
      INTO v_prod
      FROM public.products p
      WHERE (v_raw_pid <> '' AND (
        p.id::text = v_raw_pid
        OR p.legacy_id = v_raw_pid
        OR p.slug = v_raw_pid
      ))
      OR (v_raw_sku <> '' AND (
        p.legacy_id = v_raw_sku
        OR p.slug = v_raw_sku
        OR p.id::text = v_raw_sku
      ))
      ORDER BY
        CASE WHEN p.id::text = v_raw_pid THEN 0 ELSE 1 END
      LIMIT 1;
    END IF;

    -- Use authoritative DB price when available, else fallback to item unit_price
    IF v_prod.id IS NOT NULL AND v_prod.selling_price IS NOT NULL THEN
      v_unit_price := GREATEST(0, v_prod.selling_price);
    ELSE
      v_unit_price := GREATEST(0, COALESCE(
        (v_item->>'unit_price')::numeric,
        (v_item->>'unitPrice')::numeric,
        (v_item->>'price')::numeric,
        0
      ));
    END IF;

    v_line_total := v_unit_price * v_qty;
    v_cart_total := v_cart_total + v_line_total;
    v_is_eligible := false;

    IF p_applicability_type = 'all' THEN
      v_is_eligible := true;
    ELSIF p_applicability_type = 'products' THEN
      IF v_prod.id IS NOT NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.coupon_product_restrictions cpr
          WHERE cpr.coupon_id = p_coupon_id AND cpr.product_id = v_prod.id
        ) INTO v_is_eligible;
      END IF;
    ELSIF p_applicability_type = 'categories' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.coupon_category_restrictions ccr
        WHERE ccr.coupon_id = p_coupon_id
          AND (
            (v_prod.id IS NOT NULL AND v_prod.category_id IS NOT NULL
             AND ccr.product_category_id = v_prod.category_id)
            OR (v_prod.id IS NOT NULL AND lower(trim(ccr.category_key)) IN (
              lower(trim(COALESCE(v_prod.category, ''))),
              lower(trim(COALESCE(v_prod.subcategory, ''))),
              lower(trim(COALESCE(v_prod.universe_id, '')))
            ))
            OR (v_prod.id IS NULL AND lower(trim(ccr.category_key)) IN (
              lower(trim(COALESCE(v_item->>'category', ''))),
              lower(trim(COALESCE(v_item->>'subcategory', ''))),
              lower(trim(COALESCE(v_item->>'universeId', v_item->>'universe_id', '')))
            ))
          )
      ) INTO v_is_eligible;
    END IF;

    IF v_is_eligible THEN
      v_elig_total := v_elig_total + v_line_total;
      v_matched := v_matched + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT round(v_cart_total, 2), round(v_elig_total, 2), v_matched, false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.compute_coupon_eligible_amounts(uuid, text, jsonb, numeric) TO anon, authenticated;

-- Attach ENE product to ENE1911 if ENE1911 is currently 'products' with 0 restrictions
INSERT INTO public.coupon_product_restrictions (coupon_id, product_id)
SELECT c.id, p.id
FROM public.coupons c
CROSS JOIN public.products p
WHERE upper(trim(c.code)) = 'ENE1911'
  AND c.applicability_type = 'products'
  AND NOT EXISTS (
    SELECT 1 FROM public.coupon_product_restrictions cpr WHERE cpr.coupon_id = c.id
  )
  AND (p.legacy_id = 'th-mwfxqn1e' OR upper(trim(p.name)) = 'ENE')
ON CONFLICT DO NOTHING;
