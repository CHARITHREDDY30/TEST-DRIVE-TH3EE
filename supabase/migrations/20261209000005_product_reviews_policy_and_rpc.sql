-- =============================================================================
-- TH3EE — PRODUCT REVIEWS SCHEMA ENHANCEMENTS, RLS & RPCs
-- Enables customers to submit & view realistic product reviews with fit/size tags
-- and automatically keeps products.rating & products.reviews_count in sync.
-- =============================================================================

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS size_purchased text,
  ADD COLUMN IF NOT EXISTS fit_feedback text,
  ADD COLUMN IF NOT EXISTS verified_purchase boolean NOT NULL DEFAULT false;

DROP POLICY IF EXISTS "Public submit reviews" ON public.reviews;
CREATE POLICY "Public submit reviews"
  ON public.reviews
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    rating >= 1 AND rating <= 5
    AND length(trim(COALESCE(customer_name, ''))) >= 2
    AND length(trim(COALESCE(review_text, ''))) >= 5
  );

CREATE OR REPLACE FUNCTION public.get_product_reviews(p_product_ref text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_product_id uuid;
  v_rows jsonb;
BEGIN
  SELECT p.id INTO v_product_id
  FROM public.products p
  WHERE p.id::text = trim(COALESCE(p_product_ref, ''))
     OR p.legacy_id = trim(COALESCE(p_product_ref, ''))
     OR p.slug = trim(COALESCE(p_product_ref, ''))
  LIMIT 1;

  IF v_product_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'productId', r.product_id,
        'customerName', COALESCE(NULLIF(trim(r.customer_name), ''), 'TH3EE Customer'),
        'rating', r.rating,
        'title', COALESCE(r.review_title, ''),
        'comment', COALESCE(r.review_text, ''),
        'sizePurchased', r.size_purchased,
        'fitFeedback', r.fit_feedback,
        'verifiedPurchase', COALESCE(r.verified_purchase, false),
        'createdAt', r.created_at
      )
      ORDER BY r.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_rows
  FROM public.reviews r
  WHERE r.product_id = v_product_id
    AND r.is_approved = true;

  RETURN v_rows;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_product_reviews(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_product_review(
  p_product_ref text,
  p_customer_name text,
  p_rating integer,
  p_review_title text,
  p_review_text text,
  p_size_purchased text DEFAULT NULL,
  p_fit_feedback text DEFAULT NULL,
  p_customer_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_product_id uuid;
  v_clean_name text;
  v_clean_title text;
  v_clean_text text;
  v_verified boolean := false;
  v_review_id uuid;
  v_avg_rating numeric;
  v_total_count integer;
BEGIN
  v_clean_name := trim(COALESCE(p_customer_name, ''));
  v_clean_title := trim(COALESCE(p_review_title, ''));
  v_clean_text := trim(COALESCE(p_review_text, ''));

  IF length(v_clean_name) < 2 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please enter your name (at least 2 characters).');
  END IF;
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please select a rating between 1 and 5 stars.');
  END IF;
  IF length(v_clean_text) < 5 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please write a short review (at least 5 characters).');
  END IF;

  SELECT p.id INTO v_product_id
  FROM public.products p
  WHERE p.id::text = trim(COALESCE(p_product_ref, ''))
     OR p.legacy_id = trim(COALESCE(p_product_ref, ''))
     OR p.slug = trim(COALESCE(p_product_ref, ''))
  LIMIT 1;

  IF v_product_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Product not found.');
  END IF;

  IF p_customer_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.orders o
      WHERE (o.customer_id = p_customer_id OR o.customer_id IN (
        SELECT c.id FROM public.customers c WHERE c.auth_user_id = p_customer_id
      ))
      AND lower(COALESCE(o.payment_status, '')) = 'paid'
    ) INTO v_verified;
  END IF;

  INSERT INTO public.reviews (
    product_id,
    customer_id,
    customer_name,
    rating,
    review_title,
    review_text,
    size_purchased,
    fit_feedback,
    verified_purchase,
    is_approved,
    created_at,
    updated_at
  )
  VALUES (
    v_product_id,
    p_customer_id,
    v_clean_name,
    p_rating,
    NULLIF(v_clean_title, ''),
    v_clean_text,
    NULLIF(trim(COALESCE(p_size_purchased, '')), ''),
    NULLIF(trim(COALESCE(p_fit_feedback, '')), ''),
    v_verified,
    true,
    now(),
    now()
  )
  RETURNING id INTO v_review_id;

  SELECT round(avg(rating)::numeric, 1), count(*)::integer
  INTO v_avg_rating, v_total_count
  FROM public.reviews
  WHERE product_id = v_product_id AND is_approved = true;

  UPDATE public.products
  SET rating = COALESCE(v_avg_rating, 5.0),
      reviews_count = COALESCE(v_total_count, 0),
      updated_at = now()
  WHERE id = v_product_id;

  RETURN jsonb_build_object(
    'success', true,
    'reviewId', v_review_id,
    'verifiedPurchase', v_verified,
    'averageRating', COALESCE(v_avg_rating, 5.0),
    'reviewsCount', COALESCE(v_total_count, 1)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_product_review(text, text, integer, text, text, text, text, uuid) TO anon, authenticated;
