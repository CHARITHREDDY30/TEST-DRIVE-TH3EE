-- =============================================================================
-- TH3EE ATELIER — COUPON ENGINE FIX
-- Migration: 20261128090000_fix-coupon-applicability-and-expiry.sql
--
-- Fixes:
-- 1. ENE1911 applicability_type corrected from 'products' (0 products) → 'all'
--    (and any other coupons with applicability_type='products' but zero restrictions)
-- 2. expires_at end-date logic: dates stored without time now default to end-of-day
--    IST (Asia/Kolkata = UTC+5:30), so 2026-11-28 means valid until 23:59:59 IST.
-- 3. Rebuild get_public_available_coupons to show ALL public coupons regardless
--    of eligibility, with correct ineligibility reasons.
-- 4. Rebuild validate_coupon_for_cart with IST-aware date comparison.
-- 5. Rebuild compute_coupon_eligible_amounts to handle 'products' with no
--    restrictions as a configuration error (clear message).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. FIX DATA: Set applicability_type='all' for coupons that have
--    applicability_type='products' but zero product restrictions.
--    These are misconfigured — treat as All Products.
-- -----------------------------------------------------------------------------
UPDATE public.coupons c
SET applicability_type = 'all',
    updated_at = now()
WHERE c.applicability_type = 'products'
  AND NOT EXISTS (
    SELECT 1 FROM public.coupon_product_restrictions cpr WHERE cpr.coupon_id = c.id
  );

-- -----------------------------------------------------------------------------
-- 2. FIX DATA: Set applicability_type='all' for coupons that have
--    applicability_type='categories' but zero category restrictions.
-- -----------------------------------------------------------------------------
UPDATE public.coupons c
SET applicability_type = 'all',
    updated_at = now()
WHERE c.applicability_type = 'categories'
  AND NOT EXISTS (
    SELECT 1 FROM public.coupon_category_restrictions ccr WHERE ccr.coupon_id = c.id
  );

-- -----------------------------------------------------------------------------
-- 3. FIX DATA: expires_at normalization — if expires_at is at midnight UTC
--    (i.e. admin entered a date with no time, stored as YYYY-MM-DDT00:00:00Z),
--    bump it to end of that calendar day in IST (23:59:59 IST = 18:29:59 UTC).
--    This makes the expiry date INCLUSIVE as the user intends.
-- -----------------------------------------------------------------------------
UPDATE public.coupons
SET expires_at = (date_trunc('day', expires_at AT TIME ZONE 'Asia/Kolkata') + interval '23 hours 59 minutes 59 seconds') AT TIME ZONE 'Asia/Kolkata',
    updated_at = now()
WHERE expires_at IS NOT NULL
  -- Only fix dates where the IST time component is exactly 00:00:00
  -- (meaning admin entered a plain date, no time)
  AND (expires_at AT TIME ZONE 'Asia/Kolkata')::time = '00:00:00'::time;

-- -----------------------------------------------------------------------------
-- 4. REBUILD: compute_coupon_eligible_amounts
--    Fix: 'products' with zero restrictions returns cart_subtotal/0/0 with
--    a clear signal. 'all' always returns full subtotal as eligible.
-- -----------------------------------------------------------------------------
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
    v_has_restrictions := true; -- 'all' is always "configured"
  END IF;

  -- Configuration error: specific restriction type but no restrictions saved
  IF p_applicability_type IN ('products', 'categories') AND NOT v_has_restrictions THEN
    v_cart_total := GREATEST(0, COALESCE(p_fallback_subtotal, 0));
    RETURN QUERY SELECT v_cart_total, 0::numeric, 0, true;
    RETURN;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    -- Fallback when caller only supplied subtotal without item lines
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

    -- Try to resolve product from DB for authoritative price & category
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
      OR p.sku = v_raw_sku
    ))
    ORDER BY
      -- Prefer exact UUID match
      CASE WHEN p.id::text = v_raw_pid THEN 0 ELSE 1 END
    LIMIT 1;

    -- Use DB price when available, else trust caller's unit_price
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

-- -----------------------------------------------------------------------------
-- 5. REBUILD: validate_coupon_for_cart
--    Key fixes:
--    a) IST-aware expiry: compare now() AT TIME ZONE 'Asia/Kolkata' vs expires_at AT TIME ZONE 'Asia/Kolkata'
--    b) 'products' with no restrictions → clear "not configured" error
--    c) 'all' applicability with items → eligible_subtotal = fallback subtotal
--       when item lookup returns 0 (cart total used as eligible for 'all')
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_coupon_for_cart(
  p_coupon_code text,
  p_items jsonb DEFAULT '[]'::jsonb,
  p_subtotal numeric DEFAULT 0,
  p_customer_id uuid DEFAULT NULL,
  p_customer_email text DEFAULT NULL,
  p_guest_token text DEFAULT NULL,
  p_already_applied_codes text[] DEFAULT '{}'::text[]
)
RETURNS jsonb AS $$
DECLARE
  v_coupon record;
  v_clean_code text;
  v_clean_email text;
  v_clean_guest text;
  v_resolved_email text := '';
  v_resolved_customer_id uuid := p_customer_id;
  v_customer_used_count integer := 0;
  v_max_per_customer integer;
  v_has_prior_orders boolean := false;
  v_amounts record;
  v_min_basis_amount numeric := 0;
  v_discount numeric := 0;
  v_stack_conflict boolean := false;
  v_now_ist timestamp;
BEGIN
  v_clean_code := upper(trim(COALESCE(p_coupon_code, '')));
  v_clean_email := lower(trim(COALESCE(p_customer_email, '')));
  v_clean_guest := trim(COALESCE(p_guest_token, ''));
  -- Current time in IST for consistent date comparisons
  v_now_ist := now() AT TIME ZONE 'Asia/Kolkata';

  IF v_clean_code = '' THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Please enter a coupon code.');
  END IF;

  -- Fetch coupon (allows BOTH public and private coupons when validating by exact code)
  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE upper(trim(code)) = v_clean_code
  LIMIT 1;

  IF v_coupon IS NULL OR v_coupon.is_active = false THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'error', 'Invalid or inactive promotional code.'
    );
  END IF;

  -- Date window checks (using IST for start/end comparison)
  IF v_coupon.starts_at IS NOT NULL
     AND v_now_ist < (v_coupon.starts_at AT TIME ZONE 'Asia/Kolkata') THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'error', 'This promotional code is not active yet.'
    );
  END IF;

  -- End date: compare using IST date components (day-inclusive)
  IF v_coupon.expires_at IS NOT NULL THEN
    -- Use end of day in IST: coupon valid until 23:59:59 of the expiry date in IST
    DECLARE
      v_expiry_ist_eod timestamp;
    BEGIN
      v_expiry_ist_eod := date_trunc('day', v_coupon.expires_at AT TIME ZONE 'Asia/Kolkata')
                          + interval '23 hours 59 minutes 59 seconds';
      IF v_now_ist > v_expiry_ist_eod THEN
        RETURN jsonb_build_object(
          'valid', false,
          'code', v_clean_code,
          'error', 'This promotional code has expired.'
        );
      END IF;
    END;
  END IF;

  -- Total redemption limit check
  IF v_coupon.usage_limit IS NOT NULL AND COALESCE(v_coupon.usage_count, 0) >= v_coupon.usage_limit THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'error', 'This promotional code has reached its redemption limit.'
    );
  END IF;

  -- Resolve customer identifiers
  IF v_clean_email <> '' THEN
    v_resolved_email := v_clean_email;
  END IF;

  IF v_resolved_customer_id IS NOT NULL AND v_resolved_email = '' THEN
    SELECT lower(trim(email)) INTO v_resolved_email
    FROM public.customers
    WHERE id = v_resolved_customer_id OR auth_user_id = v_resolved_customer_id
    LIMIT 1;
  END IF;

  IF v_resolved_email IS NOT NULL AND v_resolved_email <> '' AND v_resolved_customer_id IS NULL THEN
    SELECT id INTO v_resolved_customer_id
    FROM public.customers
    WHERE lower(trim(email)) = v_resolved_email
    LIMIT 1;
  END IF;

  -- Optional customer restriction list
  IF (v_coupon.allowed_customer_emails IS NOT NULL AND array_length(v_coupon.allowed_customer_emails, 1) > 0)
     OR (v_coupon.allowed_customer_ids IS NOT NULL AND array_length(v_coupon.allowed_customer_ids, 1) > 0) THEN
    IF NOT (
      (v_resolved_email <> '' AND EXISTS (
        SELECT 1 FROM unnest(COALESCE(v_coupon.allowed_customer_emails, '{}'::text[])) e
        WHERE lower(trim(e)) = v_resolved_email
      ))
      OR (v_resolved_customer_id IS NOT NULL AND v_resolved_customer_id = ANY(COALESCE(v_coupon.allowed_customer_ids, '{}'::uuid[])))
    ) THEN
      RETURN jsonb_build_object(
        'valid', false,
        'code', v_clean_code,
        'error', 'This exclusive promotional code is restricted to eligible accounts.'
      );
    END IF;
  END IF;

  -- Per-customer / per-guest usage limit check
  v_max_per_customer := v_coupon.maximum_usage_per_customer;
  IF v_max_per_customer IS NOT NULL AND v_max_per_customer > 0 THEN
    IF v_resolved_customer_id IS NOT NULL OR v_resolved_email <> '' OR v_clean_guest <> '' THEN
      SELECT COUNT(*) INTO v_customer_used_count
      FROM public.coupon_redemptions r
      WHERE r.coupon_id = v_coupon.id
        AND r.status = 'completed'
        AND (
          (v_resolved_customer_id IS NOT NULL AND r.customer_id = v_resolved_customer_id)
          OR (v_resolved_email <> '' AND lower(trim(COALESCE(r.customer_email, ''))) = v_resolved_email)
          OR (v_clean_guest <> '' AND r.guest_identifier = v_clean_guest)
        );

      IF v_customer_used_count >= v_max_per_customer THEN
        RETURN jsonb_build_object(
          'valid', false,
          'code', v_clean_code,
          'already_redeemed', true,
          'error', CASE
            WHEN v_max_per_customer = 1 THEN 'You''ve already used this coupon on your account.'
            ELSE 'You have reached the maximum redemption limit (' || v_max_per_customer || ') for this coupon.'
          END
        );
      END IF;
    END IF;
  END IF;

  -- First-order-only / New-customer-only check
  IF v_coupon.is_first_order_only OR v_coupon.is_new_customer_only THEN
    IF v_resolved_customer_id IS NOT NULL OR v_resolved_email <> '' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.orders o
        WHERE lower(COALESCE(o.order_status, '')) <> 'cancelled'
          AND lower(COALESCE(o.payment_status, '')) NOT IN ('failed', 'refunded')
          AND (
            lower(COALESCE(o.payment_status, '')) = 'paid'
            OR lower(COALESCE(o.order_status, '')) IN ('confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered')
          )
          AND (
            (v_resolved_customer_id IS NOT NULL AND o.customer_id = v_resolved_customer_id)
            OR (v_resolved_email <> '' AND lower(trim(COALESCE(o.customer_email, ''))) = v_resolved_email)
          )
      ) INTO v_has_prior_orders;

      IF v_has_prior_orders THEN
        RETURN jsonb_build_object(
          'valid', false,
          'code', v_clean_code,
          'error', 'This promotional code is valid on your first TH3EE order only.'
        );
      END IF;
    END IF;
  END IF;

  -- Stacking rule check
  IF p_already_applied_codes IS NOT NULL AND array_length(p_already_applied_codes, 1) > 0 THEN
    IF NOT COALESCE(v_coupon.can_stack, false) THEN
      RETURN jsonb_build_object(
        'valid', false,
        'code', v_clean_code,
        'error', 'This coupon cannot be combined with another active coupon.'
      );
    END IF;
    SELECT EXISTS (
      SELECT 1 FROM public.coupons c2
      WHERE upper(trim(c2.code)) = ANY(
        SELECT upper(trim(x)) FROM unnest(p_already_applied_codes) x WHERE upper(trim(x)) <> v_clean_code
      )
      AND COALESCE(c2.can_stack, false) = false
    ) INTO v_stack_conflict;
    IF v_stack_conflict THEN
      RETURN jsonb_build_object(
        'valid', false,
        'code', v_clean_code,
        'error', 'The currently applied coupon cannot be stacked with another coupon.'
      );
    END IF;
  END IF;

  -- Compute authoritative cart subtotal and eligible product/category subtotal
  SELECT * INTO v_amounts
  FROM public.compute_coupon_eligible_amounts(
    v_coupon.id,
    COALESCE(v_coupon.applicability_type, 'all'),
    p_items,
    p_subtotal
  );

  -- Configuration error: specific type but no restrictions
  IF COALESCE(v_amounts.config_error, false) THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'error', 'This coupon is not configured correctly. Please contact support.'
    );
  END IF;

  -- For 'all' coupons: use cart_subtotal as eligible when items couldn't be resolved
  -- (e.g. cart items have IDs that don't match products table yet — use p_subtotal as fallback)
  IF COALESCE(v_coupon.applicability_type, 'all') = 'all' AND COALESCE(v_amounts.eligible_subtotal, 0) = 0 THEN
    -- eligible_subtotal is cart_subtotal for 'all' type — recompute using fallback
    SELECT * INTO v_amounts
    FROM public.compute_coupon_eligible_amounts(
      v_coupon.id,
      'all',
      '[]'::jsonb, -- Force fallback path
      GREATEST(p_subtotal, v_amounts.cart_subtotal)
    );
  END IF;

  IF COALESCE(v_amounts.eligible_subtotal, 0) <= 0 THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'cart_subtotal', v_amounts.cart_subtotal,
      'eligible_amount', 0,
      'error', CASE COALESCE(v_coupon.applicability_type, 'all')
        WHEN 'products' THEN 'Add an eligible product to your bag to use this coupon.'
        WHEN 'categories' THEN 'Add a product from an eligible category to use this coupon.'
        ELSE 'This coupon does not apply to the items currently in your bag.'
      END
    );
  END IF;

  -- Minimum order value: for 'all' use cart_subtotal; for restricted use eligible_subtotal
  v_min_basis_amount := CASE
    WHEN COALESCE(v_coupon.applicability_type, 'all') = 'all' THEN v_amounts.cart_subtotal
    ELSE v_amounts.eligible_subtotal
  END;

  IF v_coupon.minimum_order_amount IS NOT NULL AND v_min_basis_amount < v_coupon.minimum_order_amount THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'eligible_amount', v_amounts.eligible_subtotal,
      'cart_subtotal', v_amounts.cart_subtotal,
      'minimum_order_amount', v_coupon.minimum_order_amount,
      'shortfall_amount', round(v_coupon.minimum_order_amount - v_min_basis_amount, 2),
      'error', CASE
        WHEN COALESCE(v_coupon.applicability_type, 'all') = 'all'
          THEN 'Minimum cart value of ₹' || round(v_coupon.minimum_order_amount)::text || ' required for this coupon.'
        ELSE 'Add ₹' || round(v_coupon.minimum_order_amount - v_min_basis_amount)::text || ' more in eligible items to unlock this coupon.'
      END
    );
  END IF;

  -- Calculate discount strictly on eligible_subtotal
  IF v_coupon.discount_type = 'percentage' THEN
    v_discount := round((v_amounts.eligible_subtotal * v_coupon.discount_value / 100.0));
    IF v_coupon.maximum_discount IS NOT NULL AND v_discount > v_coupon.maximum_discount THEN
      v_discount := v_coupon.maximum_discount;
    END IF;
  ELSE
    v_discount := v_coupon.discount_value;
  END IF;

  IF v_discount > v_amounts.eligible_subtotal THEN
    v_discount := v_amounts.eligible_subtotal;
  END IF;
  v_discount := GREATEST(0, round(v_discount));

  RETURN jsonb_build_object(
    'valid', true,
    'code', v_clean_code,
    'coupon_id', v_coupon.id,
    'discount_type', v_coupon.discount_type,
    'discount_value', v_coupon.discount_value,
    'discount_amount', v_discount,
    'eligible_amount', v_amounts.eligible_subtotal,
    'cart_subtotal', v_amounts.cart_subtotal,
    'applicability_type', COALESCE(v_coupon.applicability_type, 'all'),
    'minimum_order_amount', COALESCE(v_coupon.minimum_order_amount, 0),
    'maximum_discount', v_coupon.maximum_discount,
    'can_stack', COALESCE(v_coupon.can_stack, false),
    'description', CASE WHEN v_coupon.visibility = 'public' THEN v_coupon.description ELSE NULL END
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.validate_coupon_for_cart(text, jsonb, numeric, uuid, text, text, text[]) TO anon, authenticated;

-- Backward-compatible 4-argument signature preserved
CREATE OR REPLACE FUNCTION public.validate_coupon_for_customer(
  p_coupon_code text,
  p_subtotal numeric,
  p_customer_id uuid DEFAULT NULL,
  p_customer_email text DEFAULT NULL
)
RETURNS jsonb AS $$
BEGIN
  RETURN public.validate_coupon_for_cart(
    p_coupon_code,
    '[]'::jsonb,
    p_subtotal,
    p_customer_id,
    p_customer_email,
    NULL,
    '{}'::text[]
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.validate_coupon_for_customer(text, numeric, uuid, text) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. REBUILD: get_public_available_coupons
--    Key fixes:
--    a) Show ALL public coupons that pass date/usage/customer checks,
--       even when cart eligibility is 0 (ineligible reason shown to user).
--    b) IST-aware date window in the initial filter.
--    c) Correct shortfall display for each ineligibility reason.
--    d) Configuration errors (no restrictions) shown as locked with reason.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_available_coupons(
  p_items jsonb DEFAULT '[]'::jsonb,
  p_subtotal numeric DEFAULT 0,
  p_customer_id uuid DEFAULT NULL,
  p_customer_email text DEFAULT NULL,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_coupon record;
  v_eval jsonb;
  v_amounts record;
  v_result jsonb := '[]'::jsonb;
  v_prod_names text[];
  v_cat_names text[];
  v_min_req numeric;
  v_shortfall numeric;
  v_now_ist timestamp;
  v_is_eligible boolean;
  v_savings numeric;
  v_eligible_amount numeric;
  v_ineligible_reason text;
BEGIN
  v_now_ist := now() AT TIME ZONE 'Asia/Kolkata';

  FOR v_coupon IN
    SELECT c.*
    FROM public.coupons c
    WHERE c.is_active = true
      AND c.visibility = 'public'
      AND (c.starts_at IS NULL OR (c.starts_at AT TIME ZONE 'Asia/Kolkata') <= v_now_ist)
      AND (
        c.expires_at IS NULL
        OR (
          -- Coupon is valid until end of expiry date in IST (day-inclusive)
          v_now_ist <= (
            date_trunc('day', c.expires_at AT TIME ZONE 'Asia/Kolkata')
            + interval '23 hours 59 minutes 59 seconds'
          )
        )
      )
      AND (c.usage_limit IS NULL OR COALESCE(c.usage_count, 0) < c.usage_limit)
    ORDER BY c.created_at DESC
  LOOP
    -- Run full validation to get eligibility details
    v_eval := public.validate_coupon_for_cart(
      v_coupon.code,
      p_items,
      p_subtotal,
      p_customer_id,
      p_customer_email,
      p_guest_token,
      '{}'::text[]
    );

    -- Skip if already redeemed up to customer limit or restricted to other customers
    IF COALESCE((v_eval->>'already_redeemed')::boolean, false) THEN
      CONTINUE;
    END IF;
    -- Skip first-order-only coupons where the customer doesn't qualify
    IF (v_eval->>'error') LIKE '%first TH3EE order%' THEN
      CONTINUE;
    END IF;
    -- Skip account-restricted coupons that the customer doesn't have access to
    IF (v_eval->>'error') LIKE '%restricted to eligible accounts%' THEN
      CONTINUE;
    END IF;

    -- Compute eligible amounts for display
    SELECT * INTO v_amounts
    FROM public.compute_coupon_eligible_amounts(
      v_coupon.id,
      COALESCE(v_coupon.applicability_type, 'all'),
      p_items,
      p_subtotal
    );

    -- For 'all' coupons where item lookup yields 0, use p_subtotal directly
    IF COALESCE(v_coupon.applicability_type, 'all') = 'all' AND COALESCE(v_amounts.eligible_subtotal, 0) = 0 THEN
      SELECT * INTO v_amounts
      FROM public.compute_coupon_eligible_amounts(
        v_coupon.id,
        'all',
        '[]'::jsonb,
        GREATEST(p_subtotal, COALESCE(v_amounts.cart_subtotal, 0))
      );
    END IF;

    -- Product/category labels for UI
    v_prod_names := '{}'::text[];
    v_cat_names := '{}'::text[];
    IF v_coupon.applicability_type = 'products' THEN
      SELECT COALESCE(array_agg(p.name ORDER BY p.name), '{}'::text[]) INTO v_prod_names
      FROM public.coupon_product_restrictions cpr
      JOIN public.products p ON p.id = cpr.product_id
      WHERE cpr.coupon_id = v_coupon.id;
    ELSIF v_coupon.applicability_type = 'categories' THEN
      SELECT COALESCE(array_agg(COALESCE(ccr.category_label, ccr.category_key) ORDER BY ccr.category_key), '{}'::text[]) INTO v_cat_names
      FROM public.coupon_category_restrictions ccr
      WHERE ccr.coupon_id = v_coupon.id;
    END IF;

    v_min_req := COALESCE(v_coupon.minimum_order_amount, 0);
    v_is_eligible := COALESCE((v_eval->>'valid')::boolean, false);
    v_savings := CASE WHEN v_is_eligible THEN COALESCE((v_eval->>'discount_amount')::numeric, 0) ELSE 0 END;
    v_eligible_amount := COALESCE(v_amounts.eligible_subtotal, 0);
    v_ineligible_reason := v_eval->>'error';

    -- Compute shortfall from the correct basis (cart total for 'all', eligible for restricted)
    v_shortfall := GREATEST(0, v_min_req - COALESCE(
      CASE WHEN COALESCE(v_coupon.applicability_type, 'all') = 'all'
        THEN v_amounts.cart_subtotal
        ELSE v_eligible_amount
      END,
      0
    ));

    -- Always include eligible coupons in the result
    -- Include ineligible coupons when show_locked_offer=true (minimum-order shortfall or no eligible products)
    -- Skip ONLY: config errors with show_locked_offer=false
    IF v_is_eligible THEN
      v_result := v_result || jsonb_build_object(
        'id', v_coupon.id,
        'code', v_coupon.code,
        'description', COALESCE(v_coupon.description, ''),
        'discountType', v_coupon.discount_type,
        'discountValue', v_coupon.discount_value,
        'maximumDiscount', v_coupon.maximum_discount,
        'minimumOrderAmount', v_min_req,
        'applicabilityType', COALESCE(v_coupon.applicability_type, 'all'),
        'canStack', COALESCE(v_coupon.can_stack, false),
        'maximumUsagePerCustomer', v_coupon.maximum_usage_per_customer,
        'isFirstOrderOnly', COALESCE(v_coupon.is_first_order_only, false),
        'showLockedOffer', COALESCE(v_coupon.show_locked_offer, true),
        'isEligible', true,
        'savingsAmount', v_savings,
        'eligibleAmount', v_eligible_amount,
        'shortfallAmount', 0,
        'ineligibleReason', NULL,
        'allowedProductNames', to_jsonb(v_prod_names),
        'allowedCategoryNames', to_jsonb(v_cat_names)
      );
    ELSIF COALESCE(v_coupon.show_locked_offer, true) = true THEN
      -- Show ineligible coupon with reason so customer knows how to unlock it
      v_result := v_result || jsonb_build_object(
        'id', v_coupon.id,
        'code', v_coupon.code,
        'description', COALESCE(v_coupon.description, ''),
        'discountType', v_coupon.discount_type,
        'discountValue', v_coupon.discount_value,
        'maximumDiscount', v_coupon.maximum_discount,
        'minimumOrderAmount', v_min_req,
        'applicabilityType', COALESCE(v_coupon.applicability_type, 'all'),
        'canStack', COALESCE(v_coupon.can_stack, false),
        'maximumUsagePerCustomer', v_coupon.maximum_usage_per_customer,
        'isFirstOrderOnly', COALESCE(v_coupon.is_first_order_only, false),
        'showLockedOffer', true,
        'isEligible', false,
        'savingsAmount', 0,
        'eligibleAmount', v_eligible_amount,
        'shortfallAmount', v_shortfall,
        'ineligibleReason', COALESCE(v_ineligible_reason, 'Coupon conditions not met for your current bag.'),
        'allowedProductNames', to_jsonb(v_prod_names),
        'allowedCategoryNames', to_jsonb(v_cat_names)
      );
    END IF;
  END LOOP;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_public_available_coupons(jsonb, numeric, uuid, text, text) TO anon, authenticated;
