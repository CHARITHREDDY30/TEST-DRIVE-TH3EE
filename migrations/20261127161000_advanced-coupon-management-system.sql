-- =============================================================================
-- TH3EE ATELIER — ADVANCED COUPON & PROMOTIONAL MANAGEMENT SYSTEM
-- Migration: 20261127161000_advanced-coupon-management-system.sql
-- Note: Executed inside InsForge migration transaction (no BEGIN/COMMIT).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. COUPON CATEGORIES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupon_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.coupon_categories (name, slug, description)
VALUES
  ('General', 'general', 'Standard storefront promotional coupons'),
  ('Instagram Advertisement', 'instagram-ad', 'Paid or organic Instagram ad campaigns'),
  ('Social Media Promotion', 'social-media', 'Cross-platform social media campaigns'),
  ('Student Exclusive', 'student-exclusive', 'Campus and student-verified promotions'),
  ('Influencer / Affiliate', 'influencer-affiliate', 'Creator, influencer, and affiliate partner codes'),
  ('VIP / Exclusive Customers', 'vip-exclusive', 'Invite-only VIP and top-patron offers'),
  ('First-Time Customer', 'first-time-customer', 'New patron welcome offers'),
  ('Repeat Customer / Loyalty', 'repeat-loyalty', 'Retention and loyalty rewards'),
  ('Festival / Special Event', 'festival-event', 'Seasonal, festival, and holiday drops'),
  ('Product Launch / New Drop', 'product-launch', 'New silhouette or capsule launch promotions'),
  ('Custom Campaign', 'custom-campaign', 'Custom marketing or offline poster campaigns')
ON CONFLICT (slug) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. MARKETING CAMPAIGNS (INFLUENCER / AFFILIATE / SOURCE TRACKING)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_name text NOT NULL,
  source text,
  influencer_name text,
  affiliate_id text,
  notes text,
  start_at timestamptz,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketing_campaigns_source_idx
  ON public.marketing_campaigns (lower(COALESCE(source, '')));

-- -----------------------------------------------------------------------------
-- 3. EXTEND PUBLIC.COUPONS (BACKWARD COMPATIBLE)
-- -----------------------------------------------------------------------------
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS internal_name text;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.coupon_categories(id) ON DELETE SET NULL;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public';
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS applicability_type text NOT NULL DEFAULT 'all';
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS maximum_usage_per_customer integer DEFAULT 1;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS is_first_order_only boolean NOT NULL DEFAULT false;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS is_new_customer_only boolean NOT NULL DEFAULT false;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS allowed_customer_emails text[];
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS allowed_customer_ids uuid[];
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS show_locked_offer boolean NOT NULL DEFAULT true;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS internal_notes text;

-- Constraints for visibility & applicability
ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS coupons_visibility_check;
ALTER TABLE public.coupons ADD CONSTRAINT coupons_visibility_check CHECK (visibility IN ('public', 'private'));

ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS coupons_applicability_type_check;
ALTER TABLE public.coupons ADD CONSTRAINT coupons_applicability_type_check CHECK (applicability_type IN ('all', 'products', 'categories'));

-- Normalize existing coupon codes and enforce case-insensitive uniqueness
UPDATE public.coupons
SET code = upper(trim(code))
WHERE code <> upper(trim(code));

CREATE UNIQUE INDEX IF NOT EXISTS coupons_code_upper_uniq
  ON public.coupons (upper(trim(code)));

CREATE INDEX IF NOT EXISTS coupons_visibility_active_idx
  ON public.coupons (visibility, is_active);

CREATE INDEX IF NOT EXISTS coupons_category_id_idx
  ON public.coupons (category_id);

CREATE INDEX IF NOT EXISTS coupons_campaign_id_idx
  ON public.coupons (campaign_id);

-- Map existing coupons without a category to 'general'
UPDATE public.coupons
SET category_id = (SELECT id FROM public.coupon_categories WHERE slug = 'general' LIMIT 1),
    internal_name = COALESCE(internal_name, code)
WHERE category_id IS NULL;

-- Ensure baseline public coupons BUNNY & CHANDU exist in DB if not already present (preserving ENE1911)
INSERT INTO public.coupons (
  code,
  internal_name,
  description,
  category_id,
  visibility,
  discount_type,
  discount_value,
  minimum_order_amount,
  applicability_type,
  maximum_usage_per_customer,
  is_active,
  can_stack,
  show_locked_offer
)
SELECT
  v.code,
  v.internal_name,
  v.description,
  (SELECT id FROM public.coupon_categories WHERE slug = 'general' LIMIT 1),
  'public',
  'percentage',
  v.discount_value,
  v.min_amount,
  'all',
  1,
  true,
  false,
  true
FROM (
  VALUES
    ('BUNNY', 'Happy Bunny Special', 'Happy Bunny Special — 30% OFF on drops above ₹1,000', 30::numeric, 1000::numeric),
    ('CHANDU', 'Happy Chandu Special', 'Happy Chandu Special — 20% OFF on drops above ₹500', 20::numeric, 500::numeric)
) AS v(code, internal_name, description, discount_value, min_amount)
WHERE NOT EXISTS (
  SELECT 1 FROM public.coupons c WHERE upper(trim(c.code)) = v.code
);

-- -----------------------------------------------------------------------------
-- 4. COUPON PRODUCT & CATEGORY RESTRICTIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupon_product_restrictions (
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, product_id)
);

CREATE INDEX IF NOT EXISTS coupon_product_restrictions_product_idx
  ON public.coupon_product_restrictions (product_id);

CREATE TABLE IF NOT EXISTS public.coupon_category_restrictions (
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  category_key text NOT NULL,
  category_label text,
  product_category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  PRIMARY KEY (coupon_id, category_key)
);

CREATE INDEX IF NOT EXISTS coupon_category_restrictions_key_idx
  ON public.coupon_category_restrictions (lower(category_key));

-- -----------------------------------------------------------------------------
-- 5. EXTEND COUPON REDEMPTIONS & ADD SEPARATE LINK ATTRIBUTION TRACKING
-- -----------------------------------------------------------------------------
ALTER TABLE public.coupon_redemptions ALTER COLUMN customer_email DROP NOT NULL;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS guest_identifier text;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS influencer_name text;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS affiliate_id text;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS eligible_amount numeric(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS order_gross_amount numeric(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS order_final_amount numeric(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE public.coupon_redemptions ADD COLUMN IF NOT EXISTS attribution_source text;

-- Replace fixed 1-per-customer unique indexes with per-order idempotency index
-- (per-customer limits are enforced dynamically via maximum_usage_per_customer)
DROP INDEX IF EXISTS public.coupon_redemptions_cust_coupon_uniq;
DROP INDEX IF EXISTS public.coupon_redemptions_email_coupon_uniq;

CREATE UNIQUE INDEX IF NOT EXISTS coupon_redemptions_order_coupon_uniq
  ON public.coupon_redemptions (order_id, coupon_id);

CREATE INDEX IF NOT EXISTS coupon_redemptions_coupon_status_idx
  ON public.coupon_redemptions (coupon_id, status, redeemed_at DESC);

CREATE INDEX IF NOT EXISTS coupon_redemptions_campaign_idx
  ON public.coupon_redemptions (campaign_id, redeemed_at DESC);

CREATE INDEX IF NOT EXISTS coupon_redemptions_guest_idx
  ON public.coupon_redemptions (coupon_id, guest_identifier)
  WHERE guest_identifier IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.coupon_link_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_code text NOT NULL,
  coupon_id uuid REFERENCES public.coupons(id) ON DELETE SET NULL,
  campaign_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL,
  visitor_id text,
  session_id text,
  customer_id uuid,
  landing_path text,
  visited_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS coupon_link_visits_code_idx
  ON public.coupon_link_visits (upper(coupon_code), visited_at DESC);

CREATE INDEX IF NOT EXISTS coupon_link_visits_campaign_idx
  ON public.coupon_link_visits (campaign_id, visited_at DESC);

-- -----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (PRIVATE COUPONS NEVER EXPOSED PUBLICLY)
-- -----------------------------------------------------------------------------
ALTER TABLE public.coupon_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_product_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_category_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_link_visits ENABLE ROW LEVEL SECURITY;

-- Coupons: public/anon can ONLY read active PUBLIC coupons
DROP POLICY IF EXISTS "Public read active coupons" ON public.coupons;
CREATE POLICY "Public read active coupons" ON public.coupons
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND visibility = 'public');

DROP POLICY IF EXISTS "Admin manage coupons" ON public.coupons;
CREATE POLICY "Admin manage coupons" ON public.coupons
  FOR ALL TO authenticated
  USING (public.is_th3ee_admin())
  WITH CHECK (public.is_th3ee_admin());

-- Coupon Categories
DROP POLICY IF EXISTS "Public read coupon categories" ON public.coupon_categories;
CREATE POLICY "Public read coupon categories" ON public.coupon_categories
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Admin manage coupon categories" ON public.coupon_categories;
CREATE POLICY "Admin manage coupon categories" ON public.coupon_categories
  FOR ALL TO authenticated
  USING (public.is_th3ee_admin())
  WITH CHECK (public.is_th3ee_admin());

-- Marketing Campaigns (admin only — never expose influencer/internal data publicly)
DROP POLICY IF EXISTS "Admin manage marketing campaigns" ON public.marketing_campaigns;
CREATE POLICY "Admin manage marketing campaigns" ON public.marketing_campaigns
  FOR ALL TO authenticated
  USING (public.is_th3ee_admin())
  WITH CHECK (public.is_th3ee_admin());

-- Product & Category Restrictions (public read only for active public coupons)
DROP POLICY IF EXISTS "Public read public coupon product restrictions" ON public.coupon_product_restrictions;
CREATE POLICY "Public read public coupon product restrictions" ON public.coupon_product_restrictions
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coupons c
      WHERE c.id = coupon_product_restrictions.coupon_id
        AND c.is_active = true
        AND c.visibility = 'public'
    )
  );

DROP POLICY IF EXISTS "Admin manage coupon product restrictions" ON public.coupon_product_restrictions;
CREATE POLICY "Admin manage coupon product restrictions" ON public.coupon_product_restrictions
  FOR ALL TO authenticated
  USING (public.is_th3ee_admin())
  WITH CHECK (public.is_th3ee_admin());

DROP POLICY IF EXISTS "Public read public coupon category restrictions" ON public.coupon_category_restrictions;
CREATE POLICY "Public read public coupon category restrictions" ON public.coupon_category_restrictions
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coupons c
      WHERE c.id = coupon_category_restrictions.coupon_id
        AND c.is_active = true
        AND c.visibility = 'public'
    )
  );

DROP POLICY IF EXISTS "Admin manage coupon category restrictions" ON public.coupon_category_restrictions;
CREATE POLICY "Admin manage coupon category restrictions" ON public.coupon_category_restrictions
  FOR ALL TO authenticated
  USING (public.is_th3ee_admin())
  WITH CHECK (public.is_th3ee_admin());

-- Coupon Redemptions: tighten overly permissive public policy
DROP POLICY IF EXISTS "Public service role coupon redemptions" ON public.coupon_redemptions;
DROP POLICY IF EXISTS "Customers read own coupon redemptions" ON public.coupon_redemptions;
CREATE POLICY "Customers read own coupon redemptions" ON public.coupon_redemptions
  FOR SELECT TO authenticated
  USING (
    customer_id = auth.uid()
    OR (
      customer_email IS NOT NULL
      AND lower(customer_email) = lower(COALESCE(auth.jwt()->>'email', ''))
    )
    OR public.is_th3ee_admin()
  );

DROP POLICY IF EXISTS "Admin manage coupon redemptions" ON public.coupon_redemptions;
CREATE POLICY "Admin manage coupon redemptions" ON public.coupon_redemptions
  FOR ALL TO authenticated
  USING (public.is_th3ee_admin())
  WITH CHECK (public.is_th3ee_admin());

-- Link visits: public insert for tracking ?coupon= links, admin select
DROP POLICY IF EXISTS "Public insert coupon link visits" ON public.coupon_link_visits;
CREATE POLICY "Public insert coupon link visits" ON public.coupon_link_visits
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin read coupon link visits" ON public.coupon_link_visits;
CREATE POLICY "Admin read coupon link visits" ON public.coupon_link_visits
  FOR SELECT TO authenticated
  USING (public.is_th3ee_admin());

-- -----------------------------------------------------------------------------
-- 7. HELPER FUNCTION: RESOLVE CART TOTALS & ELIGIBLE SUBTOTAL FROM DB PRODUCTS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compute_coupon_eligible_amounts(
  p_coupon_id uuid,
  p_applicability_type text,
  p_items jsonb DEFAULT '[]'::jsonb,
  p_fallback_subtotal numeric DEFAULT 0
)
RETURNS TABLE (
  cart_subtotal numeric,
  eligible_subtotal numeric,
  matched_items_count integer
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
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    -- Fallback when caller only supplied subtotal without item lines
    v_cart_total := GREATEST(0, COALESCE(p_fallback_subtotal, 0));
    IF p_applicability_type = 'all' THEN
      RETURN QUERY SELECT v_cart_total, v_cart_total, 0;
    ELSE
      RETURN QUERY SELECT v_cart_total, 0::numeric, 0;
    END IF;
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1));
    v_raw_pid := trim(COALESCE(v_item->>'product_id', v_item->>'productId', v_item->>'id', ''));
    v_raw_sku := trim(COALESCE(v_item->>'sku', ''));

    SELECT p.id, p.selling_price, p.category_id, p.category, p.subcategory, p.universe_id
    INTO v_prod
    FROM public.products p
    WHERE (v_raw_pid <> '' AND (p.id::text = v_raw_pid OR p.legacy_id = v_raw_pid OR p.slug = v_raw_pid))
       OR (v_raw_sku <> '' AND (p.legacy_id = v_raw_sku OR p.slug = v_raw_sku))
    LIMIT 1;

    -- Always prefer authoritative DB selling_price when product row exists
    IF v_prod.id IS NOT NULL AND v_prod.selling_price IS NOT NULL THEN
      v_unit_price := GREATEST(0, v_prod.selling_price);
    ELSE
      v_unit_price := GREATEST(0, COALESCE((v_item->>'unit_price')::numeric, (v_item->>'unitPrice')::numeric, (v_item->>'price')::numeric, 0));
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
            (v_prod.id IS NOT NULL AND v_prod.category_id IS NOT NULL AND ccr.product_category_id = v_prod.category_id)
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

  RETURN QUERY SELECT round(v_cart_total, 2), round(v_elig_total, 2), v_matched;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------------------------------------------
-- 8. SERVER-SIDE COUPON VALIDATION FOR CART (PUBLIC & PRIVATE CODES)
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
BEGIN
  v_clean_code := upper(trim(COALESCE(p_coupon_code, '')));
  v_clean_email := lower(trim(COALESCE(p_customer_email, '')));
  v_clean_guest := trim(COALESCE(p_guest_token, ''));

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

  -- Date window checks
  IF v_coupon.starts_at IS NOT NULL AND now() < v_coupon.starts_at THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'error', 'This promotional code is not active yet.'
    );
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND now() > v_coupon.expires_at THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'error', 'This promotional code has expired.'
    );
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

  -- Per-customer / per-guest usage limit check (defaults to 1 to preserve single-use safety)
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

  IF COALESCE(v_amounts.eligible_subtotal, 0) <= 0 THEN
    RETURN jsonb_build_object(
      'valid', false,
      'code', v_clean_code,
      'error', 'This coupon does not apply to the items currently in your bag.'
    );
  END IF;

  -- Minimum order value evaluated on eligible subtotal for restricted coupons, or full cart subtotal for 'all'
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

  -- Never expose private campaign or influencer metadata in public validation response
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
-- 9. PUBLIC AVAILABLE COUPONS RPC (NEVER RETURNS PRIVATE COUPONS)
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
BEGIN
  FOR v_coupon IN
    SELECT c.*
    FROM public.coupons c
    WHERE c.is_active = true
      AND c.visibility = 'public'
      AND (c.starts_at IS NULL OR now() >= c.starts_at)
      AND (c.expires_at IS NULL OR now() <= c.expires_at)
      AND (c.usage_limit IS NULL OR COALESCE(c.usage_count, 0) < c.usage_limit)
    ORDER BY c.created_at DESC
  LOOP
    v_eval := public.validate_coupon_for_cart(
      v_coupon.code,
      p_items,
      p_subtotal,
      p_customer_id,
      p_customer_email,
      p_guest_token,
      '{}'::text[]
    );

    -- Skip if already redeemed up to customer limit or restricted to other customers / first-order ineligible
    IF COALESCE((v_eval->>'already_redeemed')::boolean, false) THEN
      CONTINUE;
    END IF;

    SELECT * INTO v_amounts
    FROM public.compute_coupon_eligible_amounts(
      v_coupon.id,
      COALESCE(v_coupon.applicability_type, 'all'),
      p_items,
      p_subtotal
    );

    -- Product/category labels for UI clarity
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
    v_shortfall := GREATEST(0, v_min_req - COALESCE(
      CASE WHEN v_coupon.applicability_type = 'all' THEN v_amounts.cart_subtotal ELSE v_amounts.eligible_subtotal END,
      0
    ));

    -- Only show if eligible, OR if locked due to minimum order shortfall and show_locked_offer is true
    IF COALESCE((v_eval->>'valid')::boolean, false) = true THEN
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
        'savingsAmount', COALESCE((v_eval->>'discount_amount')::numeric, 0),
        'eligibleAmount', COALESCE(v_amounts.eligible_subtotal, 0),
        'shortfallAmount', 0,
        'allowedProductNames', to_jsonb(v_prod_names),
        'allowedCategoryNames', to_jsonb(v_cat_names)
      );
    ELSIF COALESCE(v_coupon.show_locked_offer, true) = true
      AND COALESCE(v_amounts.eligible_subtotal, 0) > 0
      AND v_shortfall > 0
      AND (v_eval->>'error') NOT LIKE '%first TH3EE order%'
      AND (v_eval->>'error') NOT LIKE '%restricted to eligible accounts%' THEN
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
        'eligibleAmount', COALESCE(v_amounts.eligible_subtotal, 0),
        'shortfallAmount', v_shortfall,
        'ineligibleReason', v_eval->>'error',
        'allowedProductNames', to_jsonb(v_prod_names),
        'allowedCategoryNames', to_jsonb(v_cat_names)
      );
    END IF;
  END LOOP;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_public_available_coupons(jsonb, numeric, uuid, text, text) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 10. CONCURRENCY-SAFE COMMIT & REVERSAL OF COUPON REDEMPTIONS
-- -----------------------------------------------------------------------------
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
  v_campaign record;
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
    SELECT * INTO v_campaign FROM public.marketing_campaigns WHERE id = v_coupon.campaign_id LIMIT 1;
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
    v_campaign.influencer_name,
    v_campaign.affiliate_id,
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

-- Preserve 6-argument overload so existing callers/migrations continue working seamlessly
CREATE OR REPLACE FUNCTION public.commit_coupon_redemption(
  p_order_id uuid,
  p_order_number text,
  p_coupon_code text,
  p_customer_id uuid,
  p_customer_email text,
  p_discount_amount numeric
)
RETURNS jsonb AS $$
BEGIN
  RETURN public.commit_coupon_redemption(
    p_order_id,
    p_order_number,
    p_coupon_code,
    p_customer_id,
    p_customer_email,
    p_discount_amount,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.commit_coupon_redemption(uuid, text, text, uuid, text, numeric) TO anon, authenticated;

-- Reverse coupon redemption upon cancellation / refund / failure
CREATE OR REPLACE FUNCTION public.reverse_coupon_redemption(
  p_order_id uuid,
  p_reason text DEFAULT 'order_cancelled_or_refunded'
)
RETURNS jsonb AS $$
DECLARE
  v_red record;
  v_reversed_count integer := 0;
BEGIN
  FOR v_red IN
    SELECT * FROM public.coupon_redemptions
    WHERE order_id = p_order_id AND status = 'completed'
    FOR UPDATE
  LOOP
    UPDATE public.coupon_redemptions
    SET status = 'reversed',
        reversal_ref = p_reason,
        updated_at = now()
    WHERE id = v_red.id;

    UPDATE public.coupons
    SET usage_count = GREATEST(0, COALESCE(usage_count, 0) - 1),
        updated_at = now()
    WHERE id = v_red.coupon_id;

    v_reversed_count := v_reversed_count + 1;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'reversed_count', v_reversed_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.reverse_coupon_redemption(uuid, text) TO authenticated;

-- Auto-reverse completed redemptions if an order is cancelled or refunded
CREATE OR REPLACE FUNCTION public.handle_order_coupon_reversal_trigger()
RETURNS trigger AS $$
BEGIN
  IF (
    (lower(COALESCE(NEW.order_status, '')) = 'cancelled' AND lower(COALESCE(OLD.order_status, '')) <> 'cancelled')
    OR (lower(COALESCE(NEW.payment_status, '')) IN ('refunded', 'failed') AND lower(COALESCE(OLD.payment_status, '')) NOT IN ('refunded', 'failed'))
  ) THEN
    PERFORM public.reverse_coupon_redemption(NEW.id, COALESCE(NEW.order_status, NEW.payment_status, 'reversed'));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS orders_coupon_reversal_trigger ON public.orders;
CREATE TRIGGER orders_coupon_reversal_trigger
  AFTER UPDATE OF order_status, payment_status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_order_coupon_reversal_trigger();

-- -----------------------------------------------------------------------------
-- 11. ADMIN ANALYTICS & REPORTING RPC (REAL DATABASE DATA)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_admin_coupon_analytics(
  p_start_at timestamptz DEFAULT (now() - interval '30 days'),
  p_end_at timestamptz DEFAULT now()
)
RETURNS jsonb AS $$
DECLARE
  v_summary jsonb;
  v_by_coupon jsonb;
  v_by_visibility jsonb;
  v_by_category jsonb;
  v_by_campaign jsonb;
  v_by_influencer jsonb;
BEGIN
  IF NOT public.is_th3ee_admin() THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  SELECT jsonb_build_object(
    'totalCoupons', (SELECT COUNT(*) FROM public.coupons),
    'activeCoupons', (
      SELECT COUNT(*) FROM public.coupons
      WHERE is_active = true
        AND (expires_at IS NULL OR expires_at >= now())
        AND (usage_limit IS NULL OR usage_count < usage_limit)
    ),
    'publicCoupons', (SELECT COUNT(*) FROM public.coupons WHERE visibility = 'public'),
    'privateCoupons', (SELECT COUNT(*) FROM public.coupons WHERE visibility = 'private'),
    'expiredCoupons', (
      SELECT COUNT(*) FROM public.coupons
      WHERE expires_at IS NOT NULL AND expires_at < now()
    ),
    'totalRedemptions', (
      SELECT COUNT(*) FROM public.coupon_redemptions r
      WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at
    ),
    'totalDiscountGiven', (
      SELECT COALESCE(SUM(r.discount_amount), 0) FROM public.coupon_redemptions r
      WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at
    ),
    'grossOrderRevenue', (
      SELECT COALESCE(SUM(
        CASE WHEN r.order_gross_amount > 0 THEN r.order_gross_amount ELSE COALESCE(o.subtotal, 0) + COALESCE(o.shipping_amount, 0) END
      ), 0)
      FROM public.coupon_redemptions r
      LEFT JOIN public.orders o ON o.id = r.order_id
      WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at
    ),
    'collectedRevenue', (
      SELECT COALESCE(SUM(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE COALESCE(o.total_amount, 0) END
      ), 0)
      FROM public.coupon_redemptions r
      LEFT JOIN public.orders o ON o.id = r.order_id
      WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at
    ),
    'linkVisits', (
      SELECT COUNT(*) FROM public.coupon_link_visits v
      WHERE v.visited_at BETWEEN p_start_at AND p_end_at
    )
  ) INTO v_summary;

  -- Performance by coupon
  SELECT COALESCE(jsonb_agg(t ORDER BY t.redemptions DESC, t.collectedRevenue DESC), '[]'::jsonb)
  INTO v_by_coupon
  FROM (
    SELECT
      c.id,
      c.code,
      COALESCE(c.internal_name, c.code) AS internalName,
      c.visibility,
      COALESCE(cat.name, 'General') AS categoryName,
      COALESCE(cat.slug, 'general') AS categorySlug,
      mc.campaign_name AS campaignName,
      mc.influencer_name AS influencerName,
      COUNT(r.id) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at) AS redemptions,
      COALESCE(SUM(r.discount_amount) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS discountGiven,
      COALESCE(SUM(
        CASE WHEN r.order_gross_amount > 0 THEN r.order_gross_amount ELSE COALESCE(o.subtotal, 0) + COALESCE(o.shipping_amount, 0) END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS grossRevenue,
      COALESCE(SUM(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE COALESCE(o.total_amount, 0) END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS collectedRevenue,
      COALESCE(AVG(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE o.total_amount END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS averageOrderValue,
      (
        SELECT COUNT(*) FROM public.coupon_link_visits v
        WHERE (v.coupon_id = c.id OR upper(v.coupon_code) = upper(c.code))
          AND v.visited_at BETWEEN p_start_at AND p_end_at
      ) AS linkVisits
    FROM public.coupons c
    LEFT JOIN public.coupon_categories cat ON cat.id = c.category_id
    LEFT JOIN public.marketing_campaigns mc ON mc.id = c.campaign_id
    LEFT JOIN public.coupon_redemptions r ON r.coupon_id = c.id
    LEFT JOIN public.orders o ON o.id = r.order_id
    GROUP BY c.id, c.code, c.internal_name, c.visibility, cat.name, cat.slug, mc.campaign_name, mc.influencer_name
  ) t;

  -- Public vs Private performance
  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb)
  INTO v_by_visibility
  FROM (
    SELECT
      c.visibility,
      COUNT(DISTINCT c.id) AS couponCount,
      COUNT(r.id) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at) AS redemptions,
      COALESCE(SUM(r.discount_amount) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS discountGiven,
      COALESCE(SUM(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE COALESCE(o.total_amount, 0) END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS collectedRevenue
    FROM public.coupons c
    LEFT JOIN public.coupon_redemptions r ON r.coupon_id = c.id
    LEFT JOIN public.orders o ON o.id = r.order_id
    GROUP BY c.visibility
  ) t;

  -- Performance by marketing category (Instagram, Student, Influencer, etc.)
  SELECT COALESCE(jsonb_agg(t ORDER BY t.collectedRevenue DESC), '[]'::jsonb)
  INTO v_by_category
  FROM (
    SELECT
      COALESCE(cat.name, 'General') AS categoryName,
      COALESCE(cat.slug, 'general') AS categorySlug,
      COUNT(DISTINCT c.id) AS couponCount,
      COUNT(r.id) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at) AS redemptions,
      COALESCE(SUM(r.discount_amount) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS discountGiven,
      COALESCE(SUM(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE COALESCE(o.total_amount, 0) END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS collectedRevenue
    FROM public.coupons c
    LEFT JOIN public.coupon_categories cat ON cat.id = c.category_id
    LEFT JOIN public.coupon_redemptions r ON r.coupon_id = c.id
    LEFT JOIN public.orders o ON o.id = r.order_id
    GROUP BY cat.name, cat.slug
  ) t;

  -- Performance by campaign & influencer
  SELECT COALESCE(jsonb_agg(t ORDER BY t.collectedRevenue DESC), '[]'::jsonb)
  INTO v_by_campaign
  FROM (
    SELECT
      mc.id,
      mc.campaign_name AS campaignName,
      mc.source,
      mc.influencer_name AS influencerName,
      mc.affiliate_id AS affiliateId,
      COUNT(r.id) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at) AS redemptions,
      COALESCE(SUM(r.discount_amount) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS discountGiven,
      COALESCE(SUM(
        CASE WHEN r.order_gross_amount > 0 THEN r.order_gross_amount ELSE COALESCE(o.subtotal, 0) + COALESCE(o.shipping_amount, 0) END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS grossRevenue,
      COALESCE(SUM(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE COALESCE(o.total_amount, 0) END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS collectedRevenue,
      COALESCE(AVG(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE o.total_amount END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS averageOrderValue,
      (
        SELECT COUNT(*) FROM public.coupon_link_visits v
        WHERE v.campaign_id = mc.id AND v.visited_at BETWEEN p_start_at AND p_end_at
      ) AS linkVisits
    FROM public.marketing_campaigns mc
    LEFT JOIN public.coupon_redemptions r ON r.campaign_id = mc.id
    LEFT JOIN public.orders o ON o.id = r.order_id
    GROUP BY mc.id, mc.campaign_name, mc.source, mc.influencer_name, mc.affiliate_id
  ) t;

  -- Influencer leaderboard
  SELECT COALESCE(jsonb_agg(t ORDER BY t.collectedRevenue DESC), '[]'::jsonb)
  INTO v_by_influencer
  FROM (
    SELECT
      COALESCE(r.influencer_name, mc.influencer_name) AS influencerName,
      COALESCE(r.affiliate_id, mc.affiliate_id) AS affiliateId,
      COUNT(r.id) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at) AS redemptions,
      COALESCE(SUM(r.discount_amount) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS discountGiven,
      COALESCE(SUM(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE COALESCE(o.total_amount, 0) END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS collectedRevenue,
      COALESCE(AVG(
        CASE WHEN r.order_final_amount > 0 THEN r.order_final_amount ELSE o.total_amount END
      ) FILTER (WHERE r.status = 'completed' AND r.redeemed_at BETWEEN p_start_at AND p_end_at), 0) AS averageOrderValue
    FROM public.coupon_redemptions r
    LEFT JOIN public.marketing_campaigns mc ON mc.id = r.campaign_id
    LEFT JOIN public.orders o ON o.id = r.order_id
    WHERE COALESCE(r.influencer_name, mc.influencer_name, '') <> ''
    GROUP BY COALESCE(r.influencer_name, mc.influencer_name), COALESCE(r.affiliate_id, mc.affiliate_id)
  ) t;

  RETURN jsonb_build_object(
    'summary', v_summary,
    'byCoupon', v_by_coupon,
    'byVisibility', v_by_visibility,
    'byCategory', v_by_category,
    'byCampaign', v_by_campaign,
    'byInfluencer', v_by_influencer
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_admin_coupon_analytics(timestamptz, timestamptz) TO authenticated;
