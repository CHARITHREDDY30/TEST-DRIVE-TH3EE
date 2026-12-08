-- =============================================================================
-- TH3EE — SANITIZED SUPABASE POSTGRESQL SCHEMA, FUNCTIONS, TRIGGERS & RLS
-- Extracted from InsForge backup 20261208_071139.sql.gz (PostgreSQL 15.18)
-- Ordered for clean PostgreSQL 15/17 execution (tables before SQL functions).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. SEQUENCES

-- 2. TABLES
CREATE TABLE public.admin_users (
    user_id uuid NOT NULL,
    role text DEFAULT 'admin'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_users_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'delivery_partner'::text])))
);

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    action text NOT NULL,
    actor_id uuid,
    actor_email text,
    target_type text,
    target_id text,
    previous_value jsonb,
    new_value jsonb,
    verification_source text,
    ip_address text,
    user_agent text,
    metadata jsonb
);

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    image_url text,
    parent_id uuid,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.coupon_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.coupon_category_restrictions (
    coupon_id uuid NOT NULL,
    category_key text NOT NULL,
    category_label text,
    product_category_id uuid
);

CREATE TABLE public.coupon_link_visits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    coupon_code text NOT NULL,
    coupon_id uuid,
    campaign_id uuid,
    visitor_id text,
    session_id text,
    customer_id uuid,
    landing_path text,
    visited_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.coupon_product_restrictions (
    coupon_id uuid NOT NULL,
    product_id uuid NOT NULL
);

CREATE TABLE public.coupon_redemptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    coupon_id uuid NOT NULL,
    coupon_code text NOT NULL,
    customer_id uuid,
    customer_email text,
    order_id uuid NOT NULL,
    order_number text NOT NULL,
    discount_amount numeric(10,2) DEFAULT 0.00 NOT NULL,
    status text DEFAULT 'completed'::text NOT NULL,
    redeemed_at timestamp with time zone DEFAULT now() NOT NULL,
    reversal_ref text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    guest_identifier text,
    campaign_id uuid,
    influencer_name text,
    affiliate_id text,
    eligible_amount numeric(10,2) DEFAULT 0.00 NOT NULL,
    order_gross_amount numeric(10,2) DEFAULT 0.00 NOT NULL,
    order_final_amount numeric(10,2) DEFAULT 0.00 NOT NULL,
    attribution_source text
);

CREATE TABLE public.coupons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    description text,
    discount_type text NOT NULL,
    discount_value numeric(12,2) NOT NULL,
    minimum_order_amount numeric(12,2) DEFAULT 0 NOT NULL,
    maximum_discount numeric(12,2),
    usage_limit integer,
    usage_count integer DEFAULT 0 NOT NULL,
    starts_at timestamp with time zone,
    expires_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    can_stack boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    internal_name text,
    category_id uuid,
    campaign_id uuid,
    visibility text DEFAULT 'public'::text NOT NULL,
    applicability_type text DEFAULT 'all'::text NOT NULL,
    maximum_usage_per_customer integer DEFAULT 1,
    is_first_order_only boolean DEFAULT false NOT NULL,
    is_new_customer_only boolean DEFAULT false NOT NULL,
    allowed_customer_emails text[],
    allowed_customer_ids uuid[],
    show_locked_offer boolean DEFAULT true NOT NULL,
    internal_notes text,
    CONSTRAINT coupons_applicability_type_check CHECK ((applicability_type = ANY (ARRAY['all'::text, 'products'::text, 'categories'::text]))),
    CONSTRAINT coupons_discount_type_check CHECK ((discount_type = ANY (ARRAY['percentage'::text, 'fixed'::text]))),
    CONSTRAINT coupons_discount_value_check CHECK ((discount_value > (0)::numeric)),
    CONSTRAINT coupons_visibility_check CHECK ((visibility = ANY (ARRAY['public'::text, 'private'::text])))
);

CREATE TABLE public.custom_artwork_proofs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    proof_image_url text NOT NULL,
    proof_image_key text,
    notes text,
    status text DEFAULT 'pending'::text NOT NULL,
    customer_feedback text,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT custom_artwork_proofs_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'revision_requested'::text])))
);

CREATE TABLE public.custom_quotations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    garment_base_price numeric DEFAULT 0 NOT NULL,
    printing_charges numeric DEFAULT 0 NOT NULL,
    placement_charges numeric DEFAULT 0 NOT NULL,
    artwork_charges numeric DEFAULT 0 NOT NULL,
    quantity_discount numeric DEFAULT 0 NOT NULL,
    other_fees numeric DEFAULT 0 NOT NULL,
    shipping_charges numeric DEFAULT 0 NOT NULL,
    tax_charges numeric DEFAULT 0 NOT NULL,
    subtotal numeric NOT NULL,
    final_total numeric NOT NULL,
    estimated_production_days integer DEFAULT 5,
    valid_until timestamp with time zone,
    terms text,
    status text DEFAULT 'draft'::text NOT NULL,
    accepted_at timestamp with time zone,
    line_items jsonb DEFAULT '[]'::jsonb,
    created_by text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT custom_quotations_artwork_charges_check CHECK ((artwork_charges >= (0)::numeric)),
    CONSTRAINT custom_quotations_final_total_check CHECK ((final_total >= (0)::numeric)),
    CONSTRAINT custom_quotations_garment_base_price_check CHECK ((garment_base_price >= (0)::numeric)),
    CONSTRAINT custom_quotations_other_fees_check CHECK ((other_fees >= (0)::numeric)),
    CONSTRAINT custom_quotations_placement_charges_check CHECK ((placement_charges >= (0)::numeric)),
    CONSTRAINT custom_quotations_printing_charges_check CHECK ((printing_charges >= (0)::numeric)),
    CONSTRAINT custom_quotations_quantity_discount_check CHECK ((quantity_discount >= (0)::numeric)),
    CONSTRAINT custom_quotations_shipping_charges_check CHECK ((shipping_charges >= (0)::numeric)),
    CONSTRAINT custom_quotations_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'sent'::text, 'accepted'::text, 'rejected'::text, 'expired'::text, 'revised'::text]))),
    CONSTRAINT custom_quotations_subtotal_check CHECK ((subtotal >= (0)::numeric)),
    CONSTRAINT custom_quotations_tax_charges_check CHECK ((tax_charges >= (0)::numeric))
);

CREATE TABLE public.custom_request_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    file_type text DEFAULT 'artwork'::text NOT NULL,
    file_name text NOT NULL,
    file_url text NOT NULL,
    file_key text,
    file_size_bytes bigint,
    mime_type text,
    target_placement text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT custom_request_files_file_type_check CHECK ((file_type = ANY (ARRAY['artwork'::text, 'reference'::text, 'proof'::text])))
);

CREATE TABLE public.custom_request_placements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    placement_location text NOT NULL,
    print_size text DEFAULT 'medium'::text NOT NULL,
    custom_dimensions text,
    artwork_url text,
    artwork_key text,
    notes text,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.custom_request_timeline (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    status text NOT NULL,
    title text NOT NULL,
    description text,
    actor text DEFAULT 'system'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.custom_request_variants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    color text NOT NULL,
    size text NOT NULL,
    quantity integer NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT custom_request_variants_quantity_check CHECK ((quantity > 0))
);

CREATE TABLE public.custom_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_number text NOT NULL,
    tracking_token text NOT NULL,
    customer_id uuid,
    customer_name text NOT NULL,
    customer_email text NOT NULL,
    customer_phone text NOT NULL,
    preferred_contact text DEFAULT 'whatsapp'::text,
    design_type text NOT NULL,
    design_description text,
    printing_instructions text,
    intended_use text DEFAULT 'personal'::text,
    required_date date,
    garment_category text DEFAULT 'T-Shirt'::text NOT NULL,
    fit text DEFAULT 'Oversized'::text NOT NULL,
    sleeve text DEFAULT 'Half Sleeve'::text NOT NULL,
    neck_type text DEFAULT 'Round Neck'::text NOT NULL,
    fabric text DEFAULT '100% Combed Cotton'::text NOT NULL,
    gsm text DEFAULT '240 GSM'::text NOT NULL,
    primary_color text DEFAULT 'Jet Black'::text NOT NULL,
    total_quantity integer DEFAULT 1 NOT NULL,
    status text DEFAULT 'pending_review'::text NOT NULL,
    current_quotation_id uuid,
    converted_order_id uuid,
    shipping_address jsonb DEFAULT '{}'::jsonb,
    internal_notes text,
    artwork_approval_required boolean DEFAULT true,
    approved_proof_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT custom_requests_design_type_check CHECK ((design_type = ANY (ARRAY['have_design'::text, 'have_idea'::text]))),
    CONSTRAINT custom_requests_status_check CHECK ((status = ANY (ARRAY['pending_review'::text, 'under_review'::text, 'more_info_required'::text, 'quotation_sent'::text, 'awaiting_customer_approval'::text, 'awaiting_payment'::text, 'paid'::text, 'artwork_approval_pending'::text, 'in_production'::text, 'ready_for_dispatch'::text, 'shipped'::text, 'delivered'::text, 'cancelled'::text, 'quote_expired'::text, 'rejected'::text]))),
    CONSTRAINT custom_requests_total_quantity_check CHECK ((total_quantity > 0))
);

CREATE TABLE public.customers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    auth_user_id uuid,
    full_name text NOT NULL,
    email text,
    phone text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    avatar_url text,
    last_login_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.hero_slides (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text,
    subtitle text,
    image_url text NOT NULL,
    mobile_image_url text,
    target_url text,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.inventory_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    variant_id uuid NOT NULL,
    quantity_change integer NOT NULL,
    reason text NOT NULL,
    reference_id uuid,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.loyalty_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    action text NOT NULL,
    previous_value text,
    new_value text,
    reason text NOT NULL,
    performed_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.loyalty_reward_claims (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    claim_code text NOT NULL,
    customer_id uuid NOT NULL,
    customer_email text NOT NULL,
    reward_title text DEFAULT 'Free TH3EE Cult T-Shirt'::text NOT NULL,
    reward_type text DEFAULT 'free_tshirt'::text NOT NULL,
    selected_product_id uuid,
    selected_variant_id uuid,
    selected_product_name text,
    selected_size text,
    selected_color text,
    shipping_address jsonb,
    stamps_consumed integer DEFAULT 7 NOT NULL,
    status text DEFAULT 'claimed'::text NOT NULL,
    fulfilled_order_id uuid,
    admin_notes text,
    claimed_at timestamp with time zone DEFAULT now() NOT NULL,
    fulfilled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.loyalty_stamps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    customer_email text NOT NULL,
    order_id uuid,
    order_number text NOT NULL,
    order_amount numeric(10,2) DEFAULT 0.00 NOT NULL,
    earned_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    reward_claim_id uuid,
    reversal_ref text,
    notes text,
    celebration_acknowledged boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.marketing_campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    campaign_name text NOT NULL,
    source text,
    influencer_name text,
    affiliate_id text,
    notes text,
    start_at timestamp with time zone,
    expires_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    product_id uuid,
    variant_id uuid,
    product_name text NOT NULL,
    sku text,
    size text,
    color_name text,
    quantity integer NOT NULL,
    unit_price numeric(12,2) NOT NULL,
    line_total numeric(12,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    variant_title text,
    subtotal numeric,
    image_url text,
    CONSTRAINT order_items_line_total_check CHECK ((line_total >= (0)::numeric)),
    CONSTRAINT order_items_quantity_check CHECK ((quantity > 0)),
    CONSTRAINT order_items_unit_price_check CHECK ((unit_price >= (0)::numeric))
);

CREATE TABLE public.order_tracking_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    status text NOT NULL,
    title text NOT NULL,
    message text,
    location text,
    carrier_name text,
    tracking_number text,
    tracking_url text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_number text NOT NULL,
    customer_id uuid,
    customer_name text NOT NULL,
    customer_email text,
    customer_phone text NOT NULL,
    shipping_address jsonb DEFAULT '{}'::jsonb NOT NULL,
    subtotal numeric(12,2) DEFAULT 0 NOT NULL,
    discount_amount numeric(12,2) DEFAULT 0 NOT NULL,
    shipping_amount numeric(12,2) DEFAULT 0 NOT NULL,
    total_amount numeric(12,2) DEFAULT 0 NOT NULL,
    order_status text DEFAULT 'pending'::text NOT NULL,
    payment_status text DEFAULT 'unpaid'::text NOT NULL,
    coupon_code text,
    reservation_expires_at timestamp with time zone,
    shipping_provider text,
    tracking_number text,
    tracking_url text,
    admin_notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    delivery_partner_id uuid,
    delivery_notes text,
    delivery_attempts integer DEFAULT 0,
    estimated_delivery_date text,
    delivery_status text DEFAULT 'Order confirmed'::text,
    razorpay_order_id text,
    razorpay_payment_id text,
    CONSTRAINT orders_discount_amount_check CHECK ((discount_amount >= (0)::numeric)),
    CONSTRAINT orders_order_status_check CHECK ((order_status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'processing'::text, 'packed'::text, 'shipped'::text, 'out_for_delivery'::text, 'delivered'::text, 'cancelled'::text, 'expired'::text, 'review_required'::text]))),
    CONSTRAINT orders_payment_status_check CHECK ((payment_status = ANY (ARRAY['unpaid'::text, 'pending'::text, 'paid'::text, 'failed'::text, 'refunded'::text]))),
    CONSTRAINT orders_shipping_amount_check CHECK ((shipping_amount >= (0)::numeric)),
    CONSTRAINT orders_subtotal_check CHECK ((subtotal >= (0)::numeric)),
    CONSTRAINT orders_total_amount_check CHECK ((total_amount >= (0)::numeric))
);

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    provider text DEFAULT 'manual'::text NOT NULL,
    provider_order_id text,
    provider_payment_id text,
    amount numeric(12,2) NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    verified_at timestamp with time zone,
    verification_notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payments_amount_check CHECK ((amount >= (0)::numeric)),
    CONSTRAINT payments_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'paid'::text, 'failed'::text, 'refunded'::text])))
);

CREATE TABLE public.product_variants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    sku text,
    size text NOT NULL,
    color_name text NOT NULL,
    color_code text,
    stock_quantity integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT product_variants_stock_quantity_check CHECK ((stock_quantity >= 0))
);

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    legacy_id text,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    category_id uuid,
    category text,
    subcategory text,
    universe_id text,
    selling_price numeric(12,2) DEFAULT 0 NOT NULL,
    original_price numeric(12,2),
    gsm integer,
    fabric text,
    fit text,
    image text,
    image_url text,
    image_urls jsonb DEFAULT '[]'::jsonb NOT NULL,
    sizes jsonb DEFAULT '[]'::jsonb NOT NULL,
    colors jsonb DEFAULT '[]'::jsonb NOT NULL,
    available_sizes jsonb DEFAULT '[]'::jsonb NOT NULL,
    specifications jsonb DEFAULT '{}'::jsonb NOT NULL,
    specs jsonb DEFAULT '{}'::jsonb NOT NULL,
    care jsonb DEFAULT '{}'::jsonb NOT NULL,
    badge text,
    rating numeric(3,2) DEFAULT 0,
    reviews_count integer DEFAULT 0 NOT NULL,
    in_stock boolean DEFAULT true NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT products_check CHECK (((original_price IS NULL) OR (original_price >= selling_price))),
    CONSTRAINT products_selling_price_check CHECK ((selling_price >= (0)::numeric))
);

CREATE TABLE public.reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    customer_id uuid,
    customer_name text,
    rating integer NOT NULL,
    review_title text,
    review_text text,
    is_approved boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

CREATE TABLE public.site_analytics_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id text NOT NULL,
    visitor_id text NOT NULL,
    event_type text NOT NULL,
    path text,
    item_id text,
    item_name text,
    item_category text,
    item_price numeric,
    customer_id uuid,
    customer_email text,
    customer_name text,
    device_type text DEFAULT 'desktop'::text,
    referrer text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.store_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    setting_key text NOT NULL,
    setting_value jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_public boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


-- 3. SEQUENCE OWNERS & COLUMN DEFAULTS

-- 4. CONSTRAINTS (PK, UNIQUE, CHECK, FK)
ALTER TABLE ONLY public.admin_users
    ADD CONSTRAINT admin_users_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.coupon_categories
    ADD CONSTRAINT coupon_categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.coupon_categories
    ADD CONSTRAINT coupon_categories_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.coupon_category_restrictions
    ADD CONSTRAINT coupon_category_restrictions_pkey PRIMARY KEY (coupon_id, category_key);

ALTER TABLE ONLY public.coupon_link_visits
    ADD CONSTRAINT coupon_link_visits_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.coupon_product_restrictions
    ADD CONSTRAINT coupon_product_restrictions_pkey PRIMARY KEY (coupon_id, product_id);

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_code_key UNIQUE (code);

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_artwork_proofs
    ADD CONSTRAINT custom_artwork_proofs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_quotations
    ADD CONSTRAINT custom_quotations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_request_files
    ADD CONSTRAINT custom_request_files_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_request_placements
    ADD CONSTRAINT custom_request_placements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_request_timeline
    ADD CONSTRAINT custom_request_timeline_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_request_variants
    ADD CONSTRAINT custom_request_variants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_requests
    ADD CONSTRAINT custom_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_requests
    ADD CONSTRAINT custom_requests_request_number_key UNIQUE (request_number);

ALTER TABLE ONLY public.custom_requests
    ADD CONSTRAINT custom_requests_tracking_token_key UNIQUE (tracking_token);

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_auth_user_id_key UNIQUE (auth_user_id);

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.hero_slides
    ADD CONSTRAINT hero_slides_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.loyalty_audit_logs
    ADD CONSTRAINT loyalty_audit_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.loyalty_reward_claims
    ADD CONSTRAINT loyalty_reward_claims_claim_code_key UNIQUE (claim_code);

ALTER TABLE ONLY public.loyalty_reward_claims
    ADD CONSTRAINT loyalty_reward_claims_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.loyalty_stamps
    ADD CONSTRAINT loyalty_stamps_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.marketing_campaigns
    ADD CONSTRAINT marketing_campaigns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_tracking_events
    ADD CONSTRAINT order_tracking_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_order_number_key UNIQUE (order_number);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_id_size_color_name_key UNIQUE (product_id, size, color_name);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_sku_key UNIQUE (sku);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_legacy_id_key UNIQUE (legacy_id);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.site_analytics_events
    ADD CONSTRAINT site_analytics_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.store_settings
    ADD CONSTRAINT store_settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.store_settings
    ADD CONSTRAINT store_settings_setting_key_key UNIQUE (setting_key);

ALTER TABLE ONLY public.admin_users
    ADD CONSTRAINT admin_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_category_restrictions
    ADD CONSTRAINT coupon_category_restrictions_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.coupon_category_restrictions
    ADD CONSTRAINT coupon_category_restrictions_product_category_id_fkey FOREIGN KEY (product_category_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_link_visits
    ADD CONSTRAINT coupon_link_visits_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_link_visits
    ADD CONSTRAINT coupon_link_visits_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_product_restrictions
    ADD CONSTRAINT coupon_product_restrictions_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.coupon_product_restrictions
    ADD CONSTRAINT coupon_product_restrictions_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.coupon_categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.custom_artwork_proofs
    ADD CONSTRAINT custom_artwork_proofs_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.custom_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_quotations
    ADD CONSTRAINT custom_quotations_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.custom_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_request_files
    ADD CONSTRAINT custom_request_files_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.custom_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_request_placements
    ADD CONSTRAINT custom_request_placements_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.custom_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_request_timeline
    ADD CONSTRAINT custom_request_timeline_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.custom_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_request_variants
    ADD CONSTRAINT custom_request_variants_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.custom_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_requests
    ADD CONSTRAINT custom_requests_converted_order_id_fkey FOREIGN KEY (converted_order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.custom_requests
    ADD CONSTRAINT custom_requests_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.loyalty_audit_logs
    ADD CONSTRAINT loyalty_audit_logs_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.loyalty_reward_claims
    ADD CONSTRAINT loyalty_reward_claims_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.loyalty_reward_claims
    ADD CONSTRAINT loyalty_reward_claims_fulfilled_order_id_fkey FOREIGN KEY (fulfilled_order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.loyalty_reward_claims
    ADD CONSTRAINT loyalty_reward_claims_selected_product_id_fkey FOREIGN KEY (selected_product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.loyalty_reward_claims
    ADD CONSTRAINT loyalty_reward_claims_selected_variant_id_fkey FOREIGN KEY (selected_variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.loyalty_stamps
    ADD CONSTRAINT loyalty_stamps_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.loyalty_stamps
    ADD CONSTRAINT loyalty_stamps_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.loyalty_stamps
    ADD CONSTRAINT loyalty_stamps_reward_claim_id_fkey FOREIGN KEY (reward_claim_id) REFERENCES public.loyalty_reward_claims(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_tracking_events
    ADD CONSTRAINT order_tracking_events_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_delivery_partner_id_fkey FOREIGN KEY (delivery_partner_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


-- 5. FUNCTIONS
CREATE FUNCTION public.acknowledge_stamp_celebration(p_stamp_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  UPDATE public.loyalty_stamps
  SET celebration_acknowledged = true, updated_at = now()
  WHERE id = p_stamp_id;
  RETURN true;
END;
$$;

CREATE FUNCTION public.admin_adjust_loyalty_stamps(p_customer_id uuid, p_delta_stamps integer, p_reason text, p_admin_email text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_customer record;
  v_removed_count integer := 0;
  i integer;
BEGIN
  IF p_reason IS NULL OR trim(p_reason) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'A mandatory reason is required for manual loyalty adjustments.');
  END IF;

  SELECT * INTO v_customer FROM public.customers WHERE id = p_customer_id;
  IF v_customer IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Customer not found.');
  END IF;

  IF p_delta_stamps > 0 THEN
    -- Add stamps
    FOR i IN 1..p_delta_stamps LOOP
      INSERT INTO public.loyalty_stamps (
        customer_id,
        customer_email,
        order_id,
        order_number,
        order_amount,
        earned_at,
        expires_at,
        status,
        celebration_acknowledged,
        notes
      )
      VALUES (
        p_customer_id,
        v_customer.email,
        NULL,
        'TH3EE-ADMIN-ADJ-' || upper(substr(md5(random()::text), 1, 6)),
        0.00,
        now(),
        now() + interval '12 months',
        'active',
        false,
        'Manual credit: ' || p_reason
      );
    END LOOP;
  ELSIF p_delta_stamps < 0 THEN
    -- Deduct active stamps
    WITH to_reverse AS (
      SELECT id FROM public.loyalty_stamps
      WHERE customer_id = p_customer_id AND status = 'active'
      ORDER BY earned_at DESC
      LIMIT abs(p_delta_stamps)
    )
    UPDATE public.loyalty_stamps
    SET status = 'reversed', reversal_ref = p_reason, updated_at = now()
    WHERE id IN (SELECT id FROM to_reverse);
  END IF;

  -- Record audit log
  INSERT INTO public.loyalty_audit_logs (
    customer_id,
    action,
    new_value,
    reason,
    performed_by
  )
  VALUES (
    p_customer_id,
    CASE WHEN p_delta_stamps > 0 THEN 'manual_credit' ELSE 'manual_debit' END,
    p_delta_stamps::text || ' stamps',
    p_reason,
    COALESCE(p_admin_email, 'admin@th3ee.in')
  );

  RETURN jsonb_build_object(
    'success', true,
    'delta', p_delta_stamps,
    'reason', p_reason
  );
END;
$$;

CREATE FUNCTION public.admin_create_custom_quotation(p_request_id uuid, p_payload jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_quote_id uuid;
  v_curr_ver integer := 1;
  v_subtotal numeric;
  v_final numeric;
BEGIN
  SELECT COALESCE(max(version), 0) + 1 INTO v_curr_ver
  FROM public.custom_quotations WHERE request_id = p_request_id;

  v_subtotal := COALESCE((p_payload->>'subtotal')::numeric, 0);
  v_final := COALESCE((p_payload->>'final_total')::numeric, v_subtotal);

  INSERT INTO public.custom_quotations (
    request_id,
    version,
    garment_base_price,
    printing_charges,
    placement_charges,
    artwork_charges,
    quantity_discount,
    other_fees,
    shipping_charges,
    tax_charges,
    subtotal,
    final_total,
    estimated_production_days,
    valid_until,
    terms,
    status,
    line_items,
    created_by
  ) VALUES (
    p_request_id,
    v_curr_ver,
    COALESCE((p_payload->>'garment_base_price')::numeric, 0),
    COALESCE((p_payload->>'printing_charges')::numeric, 0),
    COALESCE((p_payload->>'placement_charges')::numeric, 0),
    COALESCE((p_payload->>'artwork_charges')::numeric, 0),
    COALESCE((p_payload->>'quantity_discount')::numeric, 0),
    COALESCE((p_payload->>'other_fees')::numeric, 0),
    COALESCE((p_payload->>'shipping_charges')::numeric, 0),
    COALESCE((p_payload->>'tax_charges')::numeric, 0),
    v_subtotal,
    v_final,
    COALESCE((p_payload->>'estimated_production_days')::integer, 5),
    CASE WHEN (p_payload->>'valid_until') IS NOT NULL THEN (p_payload->>'valid_until')::timestamptz ELSE (now() + interval '7 days') END,
    p_payload->>'terms',
    'sent',
    COALESCE(p_payload->'line_items', '[]'::jsonb),
    COALESCE(p_payload->>'created_by', 'admin@th3ee.in')
  ) RETURNING id INTO v_quote_id;

  -- Update request status
  UPDATE public.custom_requests
  SET 
    current_quotation_id = v_quote_id,
    status = 'quotation_sent',
    updated_at = now()
  WHERE id = p_request_id;

  -- Timeline record
  INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
  VALUES (
    p_request_id,
    'quotation_sent',
    'Quotation Prepared & Sent (v' || v_curr_ver || ')',
    'Itemised quotation of ₹' || v_final || ' prepared by TH3EE Atelier. Awaiting customer acceptance.',
    'admin'
  );

  RETURN jsonb_build_object('success', true, 'quotationId', v_quote_id, 'version', v_curr_ver, 'status', 'quotation_sent');
END;
$$;

CREATE FUNCTION public.admin_update_custom_order_status(p_request_id uuid, p_status text, p_notes text DEFAULT NULL::text, p_tracking_number text DEFAULT NULL::text, p_tracking_url text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_req record;
  v_order_id uuid;
BEGIN
  SELECT * INTO v_req FROM public.custom_requests WHERE id = p_request_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Custom request not found');
  END IF;

  UPDATE public.custom_requests
  SET 
    status = p_status,
    internal_notes = COALESCE(p_notes, internal_notes),
    updated_at = now()
  WHERE id = p_request_id;

  -- Also update converted order if present
  IF v_req.converted_order_id IS NOT NULL THEN
    v_order_id := v_req.converted_order_id;
    IF p_status = 'shipped' THEN
      UPDATE public.orders
      SET 
        order_status = 'shipped',
        delivery_status = 'Shipped',
        tracking_number = COALESCE(p_tracking_number, tracking_number),
        tracking_url = COALESCE(p_tracking_url, tracking_url),
        updated_at = now()
      WHERE id = v_order_id;
    ELSIF p_status = 'delivered' THEN
      UPDATE public.orders
      SET order_status = 'delivered', delivery_status = 'Delivered', updated_at = now()
      WHERE id = v_order_id;
    END IF;
  END IF;

  INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
  VALUES (
    p_request_id,
    p_status,
    'Status Updated: ' || replace(initcap(replace(p_status, '_', ' ')), ' ', ' '),
    COALESCE(p_notes, 'Order progression updated by TH3EE Atelier administration.'),
    'admin'
  );

  RETURN jsonb_build_object('success', true, 'status', p_status);
END;
$$;

CREATE FUNCTION public.admin_upload_artwork_proof(p_request_id uuid, p_proof_url text, p_proof_key text, p_notes text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_proof_id uuid;
  v_ver integer := 1;
BEGIN
  SELECT COALESCE(max(version), 0) + 1 INTO v_ver
  FROM public.custom_artwork_proofs WHERE request_id = p_request_id;

  INSERT INTO public.custom_artwork_proofs (
    request_id,
    version,
    proof_image_url,
    proof_image_key,
    notes,
    status
  ) VALUES (
    p_request_id,
    v_ver,
    p_proof_url,
    p_proof_key,
    p_notes,
    'pending'
  ) RETURNING id INTO v_proof_id;

  UPDATE public.custom_requests
  SET 
    status = 'artwork_approval_pending',
    updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
  VALUES (
    p_request_id,
    'artwork_approval_pending',
    'Digital Artwork Proof Uploaded (Proof v' || v_ver || ')',
    'High-resolution digital proof ready for customer review and approval.',
    'admin'
  );

  RETURN jsonb_build_object('success', true, 'proofId', v_proof_id, 'version', v_ver, 'status', 'artwork_approval_pending');
END;
$$;

CREATE FUNCTION public.admin_verify_order_payment(p_order_id text, p_payment_reference text, p_verified_amount numeric DEFAULT NULL::numeric, p_verification_notes text DEFAULT 'Manual verification by authorized administrator'::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_is_admin boolean := false;
  v_order record;
  v_amount numeric;
BEGIN
  -- Strict Server-Side Authorization Check
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION '403 Forbidden: Only authorized administrators may manually verify payments';
  END IF;

  -- Locate order
  SELECT * INTO v_order
  FROM public.orders
  WHERE id::text = p_order_id OR order_number = p_order_id
  LIMIT 1;

  IF v_order IS NULL THEN
    RETURN false;
  END IF;

  v_amount := COALESCE(p_verified_amount, v_order.total_amount);

  -- Update order
  UPDATE public.orders
  SET payment_status = 'paid',
      order_status = 'confirmed',
      delivery_status = 'Order confirmed',
      razorpay_payment_id = COALESCE(p_payment_reference, razorpay_payment_id, 'MANUAL-' || now()::text),
      updated_at = now()
  WHERE id = v_order.id;

  -- Insert payment record
  INSERT INTO public.payments (
    order_id,
    provider,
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
    v_order.id,
    'manual_admin',
    p_payment_reference,
    v_amount,
    'INR',
    'paid',
    now(),
    p_verification_notes,
    now(),
    now()
  );

  -- Record audit log
  INSERT INTO public.audit_logs (
    action,
    actor_id,
    target_type,
    target_id,
    previous_value,
    new_value,
    verification_source,
    metadata
  )
  VALUES (
    'manual_payment_verified',
    auth.uid(),
    'order',
    v_order.id::text,
    jsonb_build_object('payment_status', v_order.payment_status),
    jsonb_build_object('payment_status', 'paid', 'verified_amount', v_amount, 'reference', p_payment_reference),
    'admin_console',
    jsonb_build_object('order_number', v_order.order_number, 'notes', p_verification_notes)
  );

  RETURN true;
END;
$$;

CREATE FUNCTION public.award_order_delivery_stamp(p_order_id uuid, p_actor text DEFAULT 'System'::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_order record;
  v_real_customer_id uuid;
  v_customer record;
  v_existing_stamp_id uuid;
  v_new_stamp_id uuid;
  v_earned_at timestamp with time zone := now();
  v_expires_at timestamp with time zone;
BEGIN
  -- 1. Fetch order
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id LIMIT 1;
  IF v_order IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  -- 2. Verify eligibility: must be paid
  IF v_order.payment_status != 'paid' THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Order is not paid');
  END IF;

  -- 3. Verify status: must be delivered
  IF lower(v_order.order_status) != 'delivered' AND lower(COALESCE(v_order.delivery_status, '')) != 'delivered' THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Order is not delivered');
  END IF;

  -- 4. Check if order has already earned a stamp (Idempotency)
  SELECT id INTO v_existing_stamp_id FROM public.loyalty_stamps WHERE order_id = p_order_id;
  IF v_existing_stamp_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'already_awarded', true, 'stamp_id', v_existing_stamp_id);
  END IF;

  -- 5. Resolve customer ID (auto-heal or link if needed)
  v_real_customer_id := v_order.customer_id;
  IF v_real_customer_id IS NULL AND v_order.customer_email IS NOT NULL AND v_order.customer_email != '' THEN
    SELECT id INTO v_real_customer_id FROM public.customers WHERE lower(email) = lower(v_order.customer_email) LIMIT 1;
    IF v_real_customer_id IS NULL THEN
      INSERT INTO public.customers (email, full_name, phone)
      VALUES (v_order.customer_email, v_order.customer_name, v_order.customer_phone)
      RETURNING id INTO v_real_customer_id;
    END IF;
  END IF;

  IF v_real_customer_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Could not resolve customer record for order');
  END IF;

  -- 6. Calculate exactly 12 calendar months expiration date
  v_expires_at := v_earned_at + interval '12 months';

  -- 7. Insert Stamp
  INSERT INTO public.loyalty_stamps (
    customer_id,
    customer_email,
    order_id,
    order_number,
    order_amount,
    earned_at,
    expires_at,
    status,
    celebration_acknowledged,
    notes
  )
  VALUES (
    v_real_customer_id,
    v_order.customer_email,
    p_order_id,
    v_order.order_number,
    COALESCE(v_order.total_amount, 0),
    v_earned_at,
    v_expires_at,
    'active',
    false,
    'Awarded upon confirmed delivery by ' || COALESCE(p_actor, 'System')
  )
  RETURNING id INTO v_new_stamp_id;

  -- 8. Log in audit table
  INSERT INTO public.loyalty_audit_logs (
    customer_id,
    action,
    new_value,
    reason,
    performed_by
  )
  VALUES (
    v_real_customer_id,
    'stamp_awarded',
    '1 stamp (Order #' || v_order.order_number || ')',
    'Order delivered successfully',
    COALESCE(p_actor, 'System')
  );

  RETURN jsonb_build_object(
    'success', true,
    'awarded', true,
    'stamp_id', v_new_stamp_id,
    'earned_at', v_earned_at,
    'expires_at', v_expires_at
  );
END;
$$;

CREATE FUNCTION public.claim_loyalty_reward(p_customer_id uuid, p_customer_email text, p_product_id uuid, p_variant_id uuid, p_size text, p_color text, p_shipping_address jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_claim_id uuid;
  v_claim_code text;
  v_stamp_ids uuid[];
  v_prod_name text := 'TH3EE Cult Oversized Graphic Tee';
  v_active_count integer;
BEGIN
  -- 1. Lock customer's active stamps for update
  SELECT array_agg(id) INTO v_stamp_ids
  FROM (
    SELECT id FROM public.loyalty_stamps
    WHERE customer_id = p_customer_id AND status = 'active' AND expires_at >= now()
    ORDER BY earned_at ASC
    LIMIT 7
    FOR UPDATE
  ) t;

  IF v_stamp_ids IS NULL OR array_length(v_stamp_ids, 1) < 7 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Insufficient active stamps. 7 unexpired stamps are required to claim a reward.'
    );
  END IF;

  -- 2. Fetch product name if specified
  IF p_product_id IS NOT NULL THEN
    SELECT name INTO v_prod_name FROM public.products WHERE id = p_product_id;
  END IF;

  -- 3. Generate unique claim code
  v_claim_code := 'TH3EE-RWD-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));

  -- 4. Create Reward Claim record
  INSERT INTO public.loyalty_reward_claims (
    claim_code,
    customer_id,
    customer_email,
    reward_title,
    reward_type,
    selected_product_id,
    selected_variant_id,
    selected_product_name,
    selected_size,
    selected_color,
    shipping_address,
    stamps_consumed,
    status,
    claimed_at
  )
  VALUES (
    v_claim_code,
    p_customer_id,
    p_customer_email,
    'Free TH3EE Reward: ' || COALESCE(v_prod_name, 'Cult T-Shirt'),
    'free_tshirt',
    p_product_id,
    p_variant_id,
    v_prod_name,
    p_size,
    p_color,
    p_shipping_address,
    7,
    'claimed',
    now()
  )
  RETURNING id INTO v_claim_id;

  -- 5. Mark the 7 stamps as consumed
  UPDATE public.loyalty_stamps
  SET status = 'consumed',
      reward_claim_id = v_claim_id,
      updated_at = now()
  WHERE id = ANY(v_stamp_ids);

  -- 6. Audit log
  INSERT INTO public.loyalty_audit_logs (
    customer_id,
    action,
    previous_value,
    new_value,
    reason,
    performed_by
  )
  VALUES (
    p_customer_id,
    'reward_claimed',
    '7 active stamps',
    'Claim #' || v_claim_code,
    'Customer claimed reward: ' || COALESCE(v_prod_name, 'Cult T-Shirt') || ' (' || COALESCE(p_size, 'Std') || ')',
    p_customer_email
  );

  RETURN jsonb_build_object(
    'success', true,
    'claim_id', v_claim_id,
    'claim_code', v_claim_code,
    'product_name', v_prod_name,
    'size', p_size,
    'color', p_color
  );
END;
$$;

CREATE FUNCTION public.clear_all_analytics_events() RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  TRUNCATE TABLE public.site_analytics_events;
  RETURN true;
END;
$$;

CREATE FUNCTION public.commit_coupon_redemption(p_order_id uuid, p_order_number text, p_coupon_code text, p_customer_id uuid, p_customer_email text, p_discount_amount numeric, p_guest_identifier text DEFAULT NULL::text, p_eligible_amount numeric DEFAULT NULL::numeric, p_order_gross_amount numeric DEFAULT NULL::numeric, p_order_final_amount numeric DEFAULT NULL::numeric, p_attribution_source text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;

CREATE FUNCTION public.compute_coupon_eligible_amounts(p_coupon_id uuid, p_applicability_type text, p_items jsonb DEFAULT '[]'::jsonb, p_fallback_subtotal numeric DEFAULT 0) RETURNS TABLE(cart_subtotal numeric, eligible_subtotal numeric, matched_items_count integer, config_error boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;

CREATE FUNCTION public.confirm_custom_order_payment(p_request_id uuid, p_token text, p_payment_id text, p_provider_order_id text, p_amount numeric, p_coupon_code text DEFAULT NULL::text, p_discount numeric DEFAULT 0) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_req record;
  v_quote record;
  v_order_id uuid;
  v_order_num text;
  v_final_payable numeric;
  v_next_status text;
BEGIN
  SELECT * INTO v_req FROM public.custom_requests WHERE id = p_request_id AND tracking_token = p_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid custom request or tracking token');
  END IF;

  SELECT * INTO v_quote FROM public.custom_quotations WHERE id = v_req.current_quotation_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'No active quotation found for this request');
  END IF;

  -- Authoritative server-side calculation
  v_final_payable := GREATEST(0, v_quote.final_total - COALESCE(p_discount, 0));

  -- Create corresponding order in public.orders if not already created
  IF v_req.converted_order_id IS NOT NULL THEN
    v_order_id := v_req.converted_order_id;
    SELECT order_number INTO v_order_num FROM public.orders WHERE id = v_order_id;
  ELSE
    v_order_id := gen_random_uuid();
    v_order_num := 'TH3EE-ORD-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 7));

    INSERT INTO public.orders (
      id,
      order_number,
      customer_id,
      customer_name,
      customer_phone,
      customer_email,
      shipping_address,
      subtotal,
      discount_amount,
      shipping_amount,
      total_amount,
      order_status,
      payment_status,
      coupon_code,
      admin_notes,
      delivery_status,
      razorpay_order_id,
      razorpay_payment_id
    ) VALUES (
      v_order_id,
      v_order_num,
      v_req.customer_id,
      v_req.customer_name,
      v_req.customer_phone,
      v_req.customer_email,
      COALESCE(v_req.shipping_address, '{}'::jsonb),
      v_quote.subtotal,
      COALESCE(p_discount, 0),
      v_quote.shipping_charges,
      v_final_payable,
      'confirmed',
      'paid',
      p_coupon_code,
      'Custom Apparel: ' || v_req.garment_category || ' (' || v_req.fit || ') x' || v_req.total_quantity || ' [Ref: ' || v_req.request_number || ']',
      'Order confirmed',
      p_provider_order_id,
      p_payment_id
    );

    -- Create single custom order item
    INSERT INTO public.order_items (
      order_id,
      product_name,
      variant_title,
      quantity,
      unit_price,
      line_total,
      subtotal
    ) VALUES (
      v_order_id,
      'Custom ' || v_req.garment_category || ' (' || v_req.fit || ')',
      v_req.primary_color || ' / ' || v_req.fit,
      v_req.total_quantity,
      v_final_payable / GREATEST(1, v_req.total_quantity),
      v_final_payable,
      v_final_payable
    );
  END IF;

  -- Record payment in payments table
  INSERT INTO public.payments (
    order_id,
    provider,
    amount,
    currency,
    status,
    provider_payment_id,
    provider_order_id,
    verified_at,
    verification_notes
  ) VALUES (
    v_order_id,
    'razorpay',
    v_final_payable,
    'INR',
    'paid',
    p_payment_id,
    p_provider_order_id,
    now(),
    'Customisation request: ' || v_req.request_number
  );

  -- Determine next status
  IF v_req.artwork_approval_required AND v_req.approved_proof_id IS NULL THEN
    v_next_status := 'artwork_approval_pending';
  ELSE
    v_next_status := 'in_production';
  END IF;

  -- Update custom request
  UPDATE public.custom_requests
  SET
    status = v_next_status,
    converted_order_id = v_order_id,
    updated_at = now()
  WHERE id = v_req.id;

  -- Log timeline
  INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
  VALUES (
    v_req.id,
    v_next_status,
    'Payment Verified (₹' || v_final_payable || ')',
    'Payment successfully verified via Razorpay [Ref: ' || p_payment_id || ']. ' || CASE WHEN v_next_status = 'in_production' THEN 'Garment production started at Tirupati Atelier.' ELSE 'Waiting for final digital artwork approval before production starts.' END,
    'payment_gateway'
  );

  RETURN jsonb_build_object(
    'success', true,
    'orderId', v_order_id,
    'orderNumber', v_order_num,
    'status', v_next_status,
    'amount', v_final_payable
  );
END;
$$;

CREATE FUNCTION public.confirm_order_payment(p_order_id uuid, p_order_number text, p_payment_id text, p_provider_order_id text, p_amount numeric) RETURNS boolean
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
$$;

CREATE FUNCTION public.customer_accept_custom_quotation(p_token text, p_quotation_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_req record;
  v_quote record;
BEGIN
  SELECT * INTO v_req FROM public.custom_requests WHERE tracking_token = p_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid customisation token');
  END IF;

  SELECT * INTO v_quote FROM public.custom_quotations WHERE id = p_quotation_id AND request_id = v_req.id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Quotation not found');
  END IF;

  IF v_quote.valid_until IS NOT NULL AND v_quote.valid_until < now() THEN
    UPDATE public.custom_quotations SET status = 'expired' WHERE id = p_quotation_id;
    UPDATE public.custom_requests SET status = 'quote_expired' WHERE id = v_req.id;
    RETURN jsonb_build_object('success', false, 'error', 'This quotation has expired. Please contact studio for a revised quote.');
  END IF;

  -- Mark quote as accepted
  UPDATE public.custom_quotations 
  SET status = 'accepted', accepted_at = now() 
  WHERE id = p_quotation_id;

  -- Update request status to awaiting_payment
  UPDATE public.custom_requests 
  SET status = 'awaiting_payment', updated_at = now() 
  WHERE id = v_req.id;

  INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
  VALUES (
    v_req.id,
    'awaiting_payment',
    'Quotation Accepted by Customer',
    'Customer accepted quotation v' || v_quote.version || ' (₹' || v_quote.final_total || '). Ready for secure payment.',
    'customer'
  );

  RETURN jsonb_build_object('success', true, 'status', 'awaiting_payment', 'finalAmount', v_quote.final_total);
END;
$$;

CREATE FUNCTION public.customer_request_quotation_changes(p_token text, p_notes text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_req record;
BEGIN
  SELECT * INTO v_req FROM public.custom_requests WHERE tracking_token = p_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid token');
  END IF;

  UPDATE public.custom_requests
  SET status = 'under_review', updated_at = now()
  WHERE id = v_req.id;

  INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
  VALUES (
    v_req.id,
    'under_review',
    'Customer Requested Changes',
    'Customer notes: ' || COALESCE(p_notes, 'Customer requested price/design adjustments.'),
    'customer'
  );

  RETURN jsonb_build_object('success', true, 'status', 'under_review');
END;
$$;

CREATE FUNCTION public.customer_respond_artwork_proof(p_token text, p_proof_id uuid, p_approved boolean, p_feedback text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_req record;
  v_proof record;
  v_new_status text;
BEGIN
  SELECT * INTO v_req FROM public.custom_requests WHERE tracking_token = p_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid tracking token');
  END IF;

  SELECT * INTO v_proof FROM public.custom_artwork_proofs WHERE id = p_proof_id AND request_id = v_req.id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Proof not found');
  END IF;

  IF p_approved THEN
    UPDATE public.custom_artwork_proofs
    SET status = 'approved', approved_at = now(), customer_feedback = p_feedback
    WHERE id = p_proof_id;

    -- If order is paid, move to in_production!
    IF v_req.status = 'paid' OR v_req.converted_order_id IS NOT NULL THEN
      v_new_status := 'in_production';
    ELSE
      v_new_status := 'awaiting_payment';
    END IF;

    UPDATE public.custom_requests
    SET 
      status = v_new_status,
      approved_proof_id = p_proof_id,
      updated_at = now()
    WHERE id = v_req.id;

    INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
    VALUES (
      v_req.id,
      v_new_status,
      'Artwork Proof Approved by Customer',
      'Proof v' || v_proof.version || ' approved. ' || CASE WHEN v_new_status = 'in_production' THEN 'Garment production initiated.' ELSE 'Ready for payment.' END,
      'customer'
    );
  ELSE
    UPDATE public.custom_artwork_proofs
    SET status = 'revision_requested', customer_feedback = p_feedback
    WHERE id = p_proof_id;

    UPDATE public.custom_requests
    SET status = 'under_review', updated_at = now()
    WHERE id = v_req.id;

    INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
    VALUES (
      v_req.id,
      'under_review',
      'Proof Revision Requested by Customer',
      'Customer feedback: ' || COALESCE(p_feedback, 'Requested modifications on digital proof.'),
      'customer'
    );
    v_new_status := 'under_review';
  END IF;

  RETURN jsonb_build_object('success', true, 'status', v_new_status, 'approved', p_approved);
END;
$$;

CREATE FUNCTION public.debug_check_constraints(p_table text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_res jsonb;
BEGIN
  SELECT jsonb_agg(jsonb_build_object('constraint_name', conname, 'definition', pg_get_constraintdef(c.oid)))
  INTO v_res
  FROM pg_constraint c
  JOIN pg_namespace n ON n.oid = c.connamespace
  WHERE c.conrelid = p_table::regclass;
  RETURN v_res;
END;
$$;

CREATE FUNCTION public.debug_table_columns(p_table text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_cols jsonb;
BEGIN
  SELECT jsonb_agg(column_name) INTO v_cols
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = p_table;
  RETURN v_cols;
END;
$$;

CREATE FUNCTION public.delete_analytics_event(p_event_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  DELETE FROM public.site_analytics_events WHERE id = p_event_id;
  RETURN true;
END;
$$;

CREATE FUNCTION public.delete_order_admin(p_order_id text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $_$
DECLARE
  v_real_id uuid;
BEGIN
  -- Check if UUID or order_number
  IF p_order_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_real_id := p_order_id::uuid;
  ELSE
    SELECT id INTO v_real_id FROM public.orders WHERE order_number = p_order_id LIMIT 1;
  END IF;

  IF v_real_id IS NOT NULL THEN
    -- Clean up dependent records safely
    DELETE FROM public.loyalty_reward_claims WHERE fulfilled_order_id = v_real_id;
    DELETE FROM public.loyalty_stamps WHERE order_id = v_real_id;
    DELETE FROM public.coupon_redemptions WHERE order_id = v_real_id;
    DELETE FROM public.order_tracking_events WHERE order_id = v_real_id;
    DELETE FROM public.order_items WHERE order_id = v_real_id;
    DELETE FROM public.payments WHERE order_id = v_real_id;
    DELETE FROM public.orders WHERE id = v_real_id;
    RETURN true;
  END IF;

  RETURN false;
END;
$_$;



--
-- Name: ensure_customer(uuid, text, text, text); Type: FUNCTION; Schema: public; Owner: project_admin
--

CREATE FUNCTION public.ensure_customer(p_user_id uuid, p_name text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_id uuid;
  v_auth_user_id uuid := NULL;
BEGIN
  -- 1. Check if customer already exists by id or auth_user_id
  SELECT id INTO v_id FROM public.customers
  WHERE id = p_user_id OR (auth_user_id IS NOT NULL AND auth_user_id = p_user_id)
  LIMIT 1;

  IF v_id IS NOT NULL THEN
    -- Update name or phone if currently empty or default placeholder
    UPDATE public.customers
    SET full_name = CASE 
            WHEN (full_name = 'Customer' OR full_name IS NULL) AND p_name IS NOT NULL AND p_name <> '' 
            THEN p_name 
            ELSE full_name 
        END,
        phone = CASE 
            WHEN (phone IS NULL OR phone = '') AND p_phone IS NOT NULL AND p_phone <> '' 
            THEN p_phone 
            ELSE phone 
        END,
        email = COALESCE(email, p_email),
        updated_at = now()
    WHERE id = v_id;
    RETURN v_id;
  END IF;

  -- 2. Verify if p_user_id exists in auth.users before setting foreign key
  IF EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    v_auth_user_id := p_user_id;
  ELSE
    v_auth_user_id := NULL;
  END IF;

  -- 3. Insert customer record with id = p_user_id
  IF v_auth_user_id IS NOT NULL THEN
    INSERT INTO public.customers (id, auth_user_id, full_name, email, phone, created_at, updated_at)
    VALUES (
      p_user_id,
      v_auth_user_id,
      COALESCE(NULLIF(p_name, ''), 'Customer'),
      p_email,
      p_phone,
      now(),
      now()
    )
    ON CONFLICT (auth_user_id) DO UPDATE
    SET full_name = CASE 
            WHEN (public.customers.full_name = 'Customer' OR public.customers.full_name IS NULL) AND EXCLUDED.full_name <> '' 
            THEN EXCLUDED.full_name 
            ELSE public.customers.full_name 
        END,
        updated_at = now()
    RETURNING id INTO v_id;
  ELSE
    INSERT INTO public.customers (id, auth_user_id, full_name, email, phone, created_at, updated_at)
    VALUES (
      p_user_id,
      NULL,
      COALESCE(NULLIF(p_name, ''), 'Customer'),
      p_email,
      p_phone,
      now(),
      now()
    )
    ON CONFLICT (id) DO UPDATE
    SET full_name = CASE 
            WHEN (public.customers.full_name = 'Customer' OR public.customers.full_name IS NULL) AND EXCLUDED.full_name <> '' 
            THEN EXCLUDED.full_name 
            ELSE public.customers.full_name 
        END,
        updated_at = now()
    RETURNING id INTO v_id;
  END IF;

  RETURN v_id;
END;
$$;

CREATE FUNCTION public.get_admin_analytics_summary(p_timeframe text DEFAULT 'all'::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_start_time timestamptz;
  v_now timestamptz := now();
  v_total_visitors bigint := 0;
  v_total_sessions bigint := 0;
  v_total_pageviews bigint := 0;
  v_mobile_visitors bigint := 0;
  v_desktop_visitors bigint := 0;
  
  v_total_orders bigint := 0;
  v_confirmed_paid_orders bigint := 0;
  v_orders_to_fulfill bigint := 0;
  v_pending_payments bigint := 0;
  v_failed_payments bigint := 0;
  v_total_revenue numeric := 0;
  v_today_revenue numeric := 0;
  v_today_orders bigint := 0;
  v_today_paid_orders bigint := 0;
  v_avg_order_value numeric := 0;
  v_completed_orders bigint := 0;
  v_pending_orders bigint := 0;
  v_refunded_amount numeric := 0;
  
  v_today_logins_count bigint := 0;
  v_total_customers bigint := 0;
  v_top_products jsonb := '[]'::jsonb;
  v_recent_logins jsonb := '[]'::jsonb;
  v_recent_orders jsonb := '[]'::jsonb;
  v_live_events jsonb := '[]'::jsonb;
  v_funnel jsonb;
  v_views_count bigint := 0;
  v_carts_count bigint := 0;
  v_checkouts_count bigint := 0;
  v_purchases_count bigint := 0;
BEGIN
  IF p_timeframe = 'today' THEN
    v_start_time := date_trunc('day', v_now);
  ELSIF p_timeframe = 'yesterday' THEN
    v_start_time := date_trunc('day', v_now - interval '1 day');
  ELSIF p_timeframe = '7days' THEN
    v_start_time := v_now - interval '7 days';
  ELSIF p_timeframe = '30days' THEN
    v_start_time := v_now - interval '30 days';
  ELSE
    v_start_time := '1970-01-01'::timestamptz;
  END IF;

  -- 1. ORDER & PAYMENT KPIS — STRICT FINANCIAL REVENUE SEPARATION
  SELECT 
    COUNT(*),
    -- Total Revenue: ONLY verified paid orders (excluding refunds)
    COALESCE(SUM(total_amount) FILTER (WHERE LOWER(payment_status) = 'paid'), 0),
    -- Confirmed Paid Orders count
    COUNT(*) FILTER (WHERE LOWER(payment_status) = 'paid'),
    -- Orders to Fulfill: ONLY fully paid orders awaiting delivery
    COUNT(*) FILTER (
      WHERE LOWER(payment_status) = 'paid' 
        AND LOWER(order_status) NOT IN ('delivered', 'cancelled')
    ),
    -- Pending payments
    COUNT(*) FILTER (WHERE LOWER(payment_status) IN ('pending', 'unpaid', 'processing')),
    -- Failed payments
    COUNT(*) FILTER (WHERE LOWER(payment_status) = 'failed'),
    -- Refunded amount
    COALESCE(SUM(total_amount) FILTER (WHERE LOWER(payment_status) = 'refunded'), 0),
    -- Average order value for paid orders
    COALESCE(AVG(total_amount) FILTER (WHERE LOWER(payment_status) = 'paid'), 0),
    -- Completed (delivered & paid) orders
    COUNT(*) FILTER (WHERE LOWER(order_status) = 'delivered' AND LOWER(payment_status) = 'paid'),
    -- Unfulfilled pending/in-transit orders
    COUNT(*) FILTER (WHERE LOWER(order_status) != 'delivered')
  INTO 
    v_total_orders,
    v_total_revenue,
    v_confirmed_paid_orders,
    v_orders_to_fulfill,
    v_pending_payments,
    v_failed_payments,
    v_refunded_amount,
    v_avg_order_value,
    v_completed_orders,
    v_pending_orders
  FROM public.orders
  WHERE created_at >= v_start_time;

  -- Today specific metrics
  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE LOWER(payment_status) = 'paid'),
    COALESCE(SUM(total_amount) FILTER (WHERE LOWER(payment_status) = 'paid'), 0)
  INTO 
    v_today_orders,
    v_today_paid_orders,
    v_today_revenue
  FROM public.orders
  WHERE created_at >= date_trunc('day', v_now);

  -- 2. Customer KPIs
  SELECT COUNT(*) INTO v_total_customers FROM public.customers;
  
  SELECT COUNT(*) 
  INTO v_today_logins_count 
  FROM public.customers 
  WHERE last_login_at >= date_trunc('day', v_now);

  -- 3. Visitor / Traffic KPIs
  SELECT 
    COALESCE(COUNT(DISTINCT visitor_id), 0),
    COALESCE(COUNT(DISTINCT session_id), 0),
    COALESCE(COUNT(*), 0),
    COALESCE(COUNT(DISTINCT visitor_id) FILTER (WHERE device_type = 'mobile'), 0),
    COALESCE(COUNT(DISTINCT visitor_id) FILTER (WHERE device_type != 'mobile'), 0)
  INTO 
    v_total_visitors,
    v_total_sessions,
    v_total_pageviews,
    v_mobile_visitors,
    v_desktop_visitors
  FROM public.site_analytics_events
  WHERE created_at >= v_start_time;

  -- Funnel counts
  SELECT 
    COALESCE(COUNT(*) FILTER (WHERE event_type = 'product_view'), 0),
    COALESCE(COUNT(*) FILTER (WHERE event_type = 'add_to_cart'), 0),
    COALESCE(COUNT(*) FILTER (WHERE event_type = 'checkout_started'), 0),
    COALESCE(COUNT(*) FILTER (WHERE event_type = 'order_placed'), 0)
  INTO 
    v_views_count,
    v_carts_count,
    v_checkouts_count,
    v_purchases_count
  FROM public.site_analytics_events
  WHERE created_at >= v_start_time;

  -- 4. Top Products (Views, Cart adds, Orders)
  WITH product_stats AS (
    SELECT 
      p.id,
      p.name,
      p.slug,
      p.category,
      p.selling_price as price,
      p.image_url,
      p.in_stock,
      COALESCE(view_counts.views, 0) as views,
      COALESCE(cart_counts.carts, 0) as cart_adds,
      COALESCE(order_counts.orders, 0) as orders_count
    FROM public.products p
    LEFT JOIN (
      SELECT COALESCE(item_id, item_name) as pid, COUNT(*) as views
      FROM public.site_analytics_events
      WHERE event_type = 'product_view' AND created_at >= v_start_time
      GROUP BY 1
    ) view_counts ON view_counts.pid = p.id::text OR view_counts.pid = p.slug OR view_counts.pid = p.name
    LEFT JOIN (
      SELECT COALESCE(item_id, item_name) as pid, COUNT(*) as carts
      FROM public.site_analytics_events
      WHERE event_type = 'add_to_cart' AND created_at >= v_start_time
      GROUP BY 1
    ) cart_counts ON cart_counts.pid = p.id::text OR cart_counts.pid = p.slug OR cart_counts.pid = p.name
    LEFT JOIN (
      SELECT product_name, SUM(quantity) as orders
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE o.created_at >= v_start_time
      GROUP BY 1
    ) order_counts ON order_counts.product_name = p.name
    ORDER BY orders_count DESC, views DESC
    LIMIT 10
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(ps.*)), '[]'::jsonb)
  INTO v_top_products
  FROM product_stats ps;

  -- 5. Recent Logins
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'customerId', c.id,
      'customerName', COALESCE(c.full_name, c.phone, 'Customer'),
      'email', c.email,
      'phone', c.phone,
      'loginAt', c.last_login_at,
      'totalOrders', COALESCE((SELECT COUNT(*) FROM public.orders o WHERE o.customer_id = c.id), 0),
      'totalSpent', COALESCE((SELECT SUM(o.total_amount) FROM public.orders o WHERE o.customer_id = c.id AND LOWER(o.payment_status) = 'paid'), 0),
      'deviceType', 'mobile'
    )
    ORDER BY c.last_login_at DESC
  ), '[]'::jsonb)
  INTO v_recent_logins
  FROM public.customers c
  WHERE c.last_login_at IS NOT NULL
  LIMIT 15;

  -- 6. Recent Orders
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'orderNumber', o.order_number,
      'customerName', o.customer_name,
      'totalAmount', o.total_amount,
      'orderStatus', o.order_status,
      'paymentStatus', o.payment_status,
      'deliveryStatus', o.delivery_status,
      'itemCount', COALESCE((SELECT SUM(quantity) FROM public.order_items WHERE order_id = o.id), 1),
      'createdAt', o.created_at
    )
    ORDER BY o.created_at DESC
  ), '[]'::jsonb)
  INTO v_recent_orders
  FROM public.orders o
  LIMIT 25;

  -- 7. Live Events Stream
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', e.id,
      'eventType', e.event_type,
      'path', e.path,
      'itemName', e.item_name,
      'itemPrice', e.item_price,
      'customerEmail', e.customer_email,
      'customerName', e.customer_name,
      'deviceType', e.device_type,
      'createdAt', e.created_at
    )
    ORDER BY e.created_at DESC
  ), '[]'::jsonb)
  INTO v_live_events
  FROM public.site_analytics_events e
  LIMIT 40;

  -- 8. Funnel Object
  v_funnel := jsonb_build_object(
    'visitors', v_total_visitors,
    'productViews', v_views_count,
    'addToCarts', v_carts_count,
    'checkouts', v_checkouts_count,
    'orders', v_confirmed_paid_orders
  );

  RETURN jsonb_build_object(
    'timeframe', p_timeframe,
    'totalVisitors', v_total_visitors,
    'totalSessions', v_total_sessions,
    'totalPageviews', v_total_pageviews,
    'mobileVisitors', v_mobile_visitors,
    'desktopVisitors', v_desktop_visitors,
    'totalCustomers', v_total_customers,
    'todayLoginsCount', v_today_logins_count,
    'totalOrders', v_total_orders,
    'confirmedPaidOrders', v_confirmed_paid_orders,
    'ordersToFulfill', v_orders_to_fulfill,
    'pendingPayments', v_pending_payments,
    'failedPayments', v_failed_payments,
    'refundedAmount', v_refunded_amount,
    'todayOrders', v_today_orders,
    'todayPaidOrders', v_today_paid_orders,
    'totalRevenue', v_total_revenue,
    'todayRevenue', v_today_revenue,
    'avgOrderValue', v_avg_order_value,
    'completedOrders', v_completed_orders,
    'pendingOrders', v_pending_orders,
    'conversionRate', CASE WHEN v_total_visitors > 0 THEN ROUND((v_confirmed_paid_orders::numeric / v_total_visitors::numeric) * 100, 2) ELSE 0 END,
    'cartAbandonmentRate', CASE WHEN v_carts_count > 0 THEN ROUND(((v_carts_count - v_confirmed_paid_orders)::numeric / v_carts_count::numeric) * 100, 1) ELSE 0 END,
    'topProducts', v_top_products,
    'recentLogins', v_recent_logins,
    'recentOrders', v_recent_orders,
    'liveEvents', v_live_events,
    'funnel', v_funnel,
    'generatedAt', now()
  );
END;
$$;

CREATE FUNCTION public.get_admin_coupon_analytics(p_start_at timestamp with time zone DEFAULT (now() - '30 days'::interval), p_end_at timestamp with time zone DEFAULT now()) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;

CREATE FUNCTION public.get_all_custom_requests_admin() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_list jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC), '[]'::jsonb) INTO v_list
  FROM (
    SELECT 
      cr.*,
      (SELECT to_jsonb(q) FROM public.custom_quotations q WHERE q.request_id = cr.id ORDER BY version DESC LIMIT 1) as active_quotation,
      (SELECT count(*)::integer FROM public.custom_request_files f WHERE f.request_id = cr.id) as files_count,
      (SELECT count(*)::integer FROM public.custom_artwork_proofs pr WHERE pr.request_id = cr.id) as proofs_count
    FROM public.custom_requests cr
  ) r;

  RETURN jsonb_build_object('success', true, 'requests', v_list);
END;
$$;

CREATE FUNCTION public.get_all_orders_admin() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_is_admin boolean := false;
  v_res jsonb;
BEGIN
  -- Strict Server-Side Authorization: only active admin users can retrieve full order list
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION '403 Forbidden: Administrator authorization required to view orders catalog';
  END IF;

  SELECT COALESCE(jsonb_agg(
    to_jsonb(o.*) || jsonb_build_object(
      'order_items', COALESCE((
        SELECT jsonb_agg(to_jsonb(oi.*))
        FROM public.order_items oi
        WHERE oi.order_id = o.id
      ), '[]'::jsonb),
      'payments', COALESCE((
        SELECT jsonb_agg(to_jsonb(p.*))
        FROM public.payments p
        WHERE p.order_id = o.id
      ), '[]'::jsonb)
    )
    ORDER BY o.created_at DESC
  ), '[]'::jsonb) INTO v_res
  FROM public.orders o;

  RETURN v_res;
END;
$$;

CREATE FUNCTION public.get_custom_request_by_token(p_token text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_req record;
  v_variants jsonb;
  v_placements jsonb;
  v_files jsonb;
  v_quotation jsonb;
  v_proofs jsonb;
  v_timeline jsonb;
BEGIN
  SELECT * INTO v_req FROM public.custom_requests WHERE tracking_token = p_token OR request_number = p_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Customisation request not found');
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(v)), '[]'::jsonb) INTO v_variants
  FROM public.custom_request_variants v WHERE request_id = v_req.id;

  SELECT COALESCE(jsonb_agg(to_jsonb(p)), '[]'::jsonb) INTO v_placements
  FROM public.custom_request_placements p WHERE request_id = v_req.id;

  SELECT COALESCE(jsonb_agg(to_jsonb(f)), '[]'::jsonb) INTO v_files
  FROM public.custom_request_files f WHERE request_id = v_req.id;

  SELECT to_jsonb(q) INTO v_quotation
  FROM public.custom_quotations q 
  WHERE request_id = v_req.id AND status IN ('sent', 'accepted', 'draft')
  ORDER BY version DESC LIMIT 1;

  SELECT COALESCE(jsonb_agg(to_jsonb(pr) ORDER BY pr.version DESC), '[]'::jsonb) INTO v_proofs
  FROM public.custom_artwork_proofs pr WHERE request_id = v_req.id;

  SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.created_at ASC), '[]'::jsonb) INTO v_timeline
  FROM public.custom_request_timeline t WHERE request_id = v_req.id;

  RETURN jsonb_build_object(
    'success', true,
    'request', to_jsonb(v_req),
    'variants', v_variants,
    'placements', v_placements,
    'files', v_files,
    'activeQuotation', v_quotation,
    'proofs', v_proofs,
    'timeline', v_timeline
  );
END;
$$;

CREATE FUNCTION public.get_customer_custom_requests(p_customer_id uuid, p_email text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_list jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC), '[]'::jsonb) INTO v_list
  FROM public.custom_requests r
  WHERE (p_customer_id IS NOT NULL AND r.customer_id = p_customer_id)
     OR (p_email IS NOT NULL AND lower(r.customer_email) = lower(p_email));

  RETURN jsonb_build_object('success', true, 'requests', v_list);
END;
$$;

CREATE FUNCTION public.get_customer_loyalty_summary(p_customer_id uuid DEFAULT NULL::uuid, p_customer_email text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_clean_email text;
  v_resolved_cust_id uuid := p_customer_id;
  v_active_stamps jsonb;
  v_consumed_stamps jsonb;
  v_expired_stamps jsonb;
  v_active_count integer := 0;
  v_claims jsonb;
  v_unacknowledged_stamp record;
  v_new_stamp_celebration jsonb := NULL;
  v_can_claim boolean := false;
  v_unlocked_rewards_count integer := 0;
BEGIN
  v_clean_email := lower(trim(COALESCE(p_customer_email, '')));

  IF v_resolved_cust_id IS NULL AND v_clean_email != '' THEN
    SELECT id INTO v_resolved_cust_id FROM public.customers WHERE lower(email) = v_clean_email LIMIT 1;
  END IF;

  IF v_resolved_cust_id IS NULL THEN
    RETURN jsonb_build_object(
      'configured', true,
      'authenticated', false,
      'active_stamps_count', 0,
      'stamps_needed_for_reward', 7,
      'can_claim_reward', false,
      'active_stamps', '[]'::jsonb,
      'reward_claims', '[]'::jsonb
    );
  END IF;

  -- Lazily expire stamps that passed their 12 calendar month threshold
  UPDATE public.loyalty_stamps
  SET status = 'expired', updated_at = now()
  WHERE customer_id = v_resolved_cust_id 
    AND status = 'active' 
    AND expires_at < now();

  -- Active unexpired stamps
  SELECT count(*), COALESCE(json_agg(s ORDER BY s.earned_at ASC)::jsonb, '[]'::jsonb)
  INTO v_active_count, v_active_stamps
  FROM (
    SELECT id, order_id, order_number, order_amount, earned_at, expires_at, status, celebration_acknowledged
    FROM public.loyalty_stamps
    WHERE customer_id = v_resolved_cust_id AND status = 'active' AND expires_at >= now()
  ) s;

  -- Check for any newly earned stamp that hasn't been celebrated yet
  SELECT id, order_number, earned_at INTO v_unacknowledged_stamp
  FROM public.loyalty_stamps
  WHERE customer_id = v_resolved_cust_id AND celebration_acknowledged = false AND status = 'active'
  ORDER BY earned_at DESC
  LIMIT 1;

  IF v_unacknowledged_stamp.id IS NOT NULL THEN
    v_new_stamp_celebration := jsonb_build_object(
      'stamp_id', v_unacknowledged_stamp.id,
      'order_number', v_unacknowledged_stamp.order_number,
      'earned_at', v_unacknowledged_stamp.earned_at
    );
  END IF;

  -- Claims history
  SELECT COALESCE(json_agg(c ORDER BY c.claimed_at DESC)::jsonb, '[]'::jsonb)
  INTO v_claims
  FROM (
    SELECT id, claim_code, reward_title, reward_type, selected_product_name, selected_size, selected_color,
           status, claimed_at, fulfilled_at, admin_notes
    FROM public.loyalty_reward_claims
    WHERE customer_id = v_resolved_cust_id
  ) c;

  v_unlocked_rewards_count := v_active_count / 7;
  v_can_claim := (v_active_count >= 7);

  RETURN jsonb_build_object(
    'configured', true,
    'authenticated', true,
    'customer_id', v_resolved_cust_id,
    'active_stamps_count', v_active_count,
    'stamps_needed_for_reward', 7,
    'can_claim_reward', v_can_claim,
    'unlocked_rewards_count', v_unlocked_rewards_count,
    'active_stamps', v_active_stamps,
    'new_stamp_celebration', v_new_stamp_celebration,
    'reward_claims', v_claims
  );
END;
$$;

CREATE FUNCTION public.get_order_by_identifier(p_identifier text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $_$
DECLARE
  v_res jsonb;
BEGIN
  SELECT to_jsonb(o.*) || jsonb_build_object(
    'order_items', COALESCE((
      SELECT jsonb_agg(to_jsonb(oi.*))
      FROM public.order_items oi
      WHERE oi.order_id = o.id
    ), '[]'::jsonb),
    'payments', COALESCE((
      SELECT jsonb_agg(to_jsonb(p.*))
      FROM public.payments p
      WHERE p.order_id = o.id
    ), '[]'::jsonb)
  ) INTO v_res
  FROM public.orders o
  WHERE o.order_number = p_identifier
     OR (p_identifier ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' AND o.id = p_identifier::uuid)
  LIMIT 1;

  RETURN v_res;
END;
$_$;



--
-- Name: get_public_available_coupons(jsonb, numeric, uuid, text, text); Type: FUNCTION; Schema: public; Owner: project_admin
--

CREATE FUNCTION public.get_public_available_coupons(p_items jsonb DEFAULT '[]'::jsonb, p_subtotal numeric DEFAULT 0, p_customer_id uuid DEFAULT NULL::uuid, p_customer_email text DEFAULT NULL::text, p_guest_token text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.customers (id, auth_user_id, full_name, email, phone, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.id,
    COALESCE(NEW.profile->>'name', NEW.profile->>'full_name', 'Customer'),
    NEW.email,
    COALESCE(NEW.profile->>'phone', ''),
    NEW.created_at,
    now()
  )
  ON CONFLICT (auth_user_id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = CASE 
          WHEN public.customers.full_name = 'Customer' AND EXCLUDED.full_name <> 'Customer' 
          THEN EXCLUDED.full_name 
          ELSE public.customers.full_name 
      END,
      updated_at = now();
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.handle_order_coupon_reversal_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  IF (
    (lower(COALESCE(NEW.order_status, '')) = 'cancelled' AND lower(COALESCE(OLD.order_status, '')) <> 'cancelled')
    OR (lower(COALESCE(NEW.payment_status, '')) IN ('refunded', 'failed') AND lower(COALESCE(OLD.payment_status, '')) NOT IN ('refunded', 'failed'))
  ) THEN
    PERFORM public.reverse_coupon_redemption(NEW.id, COALESCE(NEW.order_status, NEW.payment_status, 'reversed'));
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.is_th3ee_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.admin_users AS a
        WHERE a.user_id = auth.uid()
          AND a.role = 'admin'
          AND a.is_active = TRUE
    );
$$;

CREATE FUNCTION public.is_th3ee_delivery_partner() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.admin_users AS a
        WHERE a.user_id = auth.uid()
          AND a.role IN ('delivery_partner', 'admin')
          AND a.is_active = TRUE
    );
$$;

CREATE FUNCTION public.log_site_event(p_session_id text, p_visitor_id text, p_event_type text, p_path text DEFAULT NULL::text, p_item_id text DEFAULT NULL::text, p_item_name text DEFAULT NULL::text, p_item_category text DEFAULT NULL::text, p_item_price numeric DEFAULT NULL::numeric, p_customer_id uuid DEFAULT NULL::uuid, p_customer_email text DEFAULT NULL::text, p_customer_name text DEFAULT NULL::text, p_device_type text DEFAULT 'desktop'::text, p_referrer text DEFAULT NULL::text, p_metadata jsonb DEFAULT '{}'::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO public.site_analytics_events (
    session_id,
    visitor_id,
    event_type,
    path,
    item_id,
    item_name,
    item_category,
    item_price,
    customer_id,
    customer_email,
    customer_name,
    device_type,
    referrer,
    metadata,
    created_at
  ) VALUES (
    p_session_id,
    p_visitor_id,
    p_event_type,
    p_path,
    p_item_id,
    p_item_name,
    p_item_category,
    p_item_price,
    p_customer_id,
    p_customer_email,
    p_customer_name,
    COALESCE(p_device_type, 'desktop'),
    p_referrer,
    COALESCE(p_metadata, '{}'::jsonb),
    now()
  )
  RETURNING id INTO v_id;

  -- If it's a login event or customer event, also touch customer's last_login_at
  IF p_customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET last_login_at = now()
    WHERE id = p_customer_id OR auth_user_id = p_customer_id;
  ELSIF p_customer_email IS NOT NULL THEN
    UPDATE public.customers
    SET last_login_at = now()
    WHERE email = p_customer_email;
  END IF;

  RETURN v_id;
END;
$$;

CREATE FUNCTION public.record_coupon_link_visit(p_coupon_code text, p_visitor_id text DEFAULT NULL::text, p_session_id text DEFAULT NULL::text, p_customer_id uuid DEFAULT NULL::uuid, p_landing_path text DEFAULT '/'::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;

CREATE FUNCTION public.record_order_tracking_event(p_order_id uuid, p_status text, p_title text, p_message text DEFAULT NULL::text, p_carrier text DEFAULT NULL::text, p_tracking_number text DEFAULT NULL::text, p_tracking_url text DEFAULT NULL::text, p_location text DEFAULT NULL::text, p_created_by text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_event_id uuid;
BEGIN
  INSERT INTO public.order_tracking_events (
    order_id,
    status,
    title,
    message,
    location,
    carrier_name,
    tracking_number,
    tracking_url,
    created_by,
    created_at
  )
  VALUES (
    p_order_id,
    p_status,
    p_title,
    p_message,
    p_location,
    p_carrier,
    p_tracking_number,
    p_tracking_url,
    p_created_by,
    now()
  )
  RETURNING id INTO v_event_id;

  RETURN v_event_id;
END;
$$;

CREATE FUNCTION public.reset_all_demo_data() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_is_admin boolean := false;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION '403 Forbidden: Administrator authorization required to reset data';
  END IF;

  DELETE FROM public.site_analytics_events;

  INSERT INTO public.audit_logs (
    action,
    actor_id,
    target_type,
    target_id,
    verification_source,
    metadata
  )
  VALUES (
    'analytics_events_reset',
    auth.uid(),
    'site_analytics_events',
    'all',
    'admin_console',
    jsonb_build_object('timestamp', now())
  );

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Analytics events successfully cleared by administrator.'
  );
END;
$$;

CREATE FUNCTION public.reverse_coupon_redemption(p_order_id uuid, p_reason text DEFAULT 'order_cancelled_or_refunded'::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;

CREATE FUNCTION public.submit_customisation_request(p_data jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $_$
DECLARE
  v_req_id uuid;
  v_req_num text;
  v_token text;
  v_cust_id uuid;
  v_var record;
  v_plc record;
  v_file record;
BEGIN
  -- Generate unique request number (e.g. TH3EE-CUST-8F4A1)
  v_req_num := 'TH3EE-CUST-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  -- Generate unguessable 32-character tracking token
  v_token := lower(md5(random()::text || clock_timestamp()::text) || md5(v_req_num));

  -- Handle optional customer ID with safe existence check against public.customers
  IF (p_data->>'customer_id') IS NOT NULL AND (p_data->>'customer_id') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT id INTO v_cust_id FROM public.customers WHERE id = (p_data->>'customer_id')::uuid;
    IF NOT FOUND THEN
      v_cust_id := NULL;
    END IF;
  ELSE
    v_cust_id := NULL;
  END IF;

  -- Insert custom request
  INSERT INTO public.custom_requests (
    request_number,
    tracking_token,
    customer_id,
    customer_name,
    customer_email,
    customer_phone,
    preferred_contact,
    design_type,
    design_description,
    printing_instructions,
    intended_use,
    required_date,
    garment_category,
    fit,
    sleeve,
    neck_type,
    fabric,
    gsm,
    primary_color,
    total_quantity,
    status,
    shipping_address,
    internal_notes,
    artwork_approval_required
  ) VALUES (
    v_req_num,
    v_token,
    v_cust_id,
    COALESCE(p_data->>'customer_name', 'Customer'),
    COALESCE(p_data->>'customer_email', ''),
    COALESCE(p_data->>'customer_phone', ''),
    COALESCE(p_data->>'preferred_contact', 'whatsapp'),
    COALESCE(p_data->>'design_type', 'have_design'),
    p_data->>'design_description',
    p_data->>'printing_instructions',
    COALESCE(p_data->>'intended_use', 'personal'),
    CASE WHEN (p_data->>'required_date') IS NOT NULL AND (p_data->>'required_date') != '' THEN (p_data->>'required_date')::date ELSE NULL END,
    COALESCE(p_data->>'garment_category', 'T-Shirt'),
    COALESCE(p_data->>'fit', 'Oversized'),
    COALESCE(p_data->>'sleeve', 'Half Sleeve'),
    COALESCE(p_data->>'neck_type', 'Round Neck'),
    COALESCE(p_data->>'fabric', '100% Combed Cotton'),
    COALESCE(p_data->>'gsm', '240 GSM'),
    COALESCE(p_data->>'primary_color', 'Jet Black'),
    COALESCE((p_data->>'total_quantity')::integer, 1),
    'pending_review',
    COALESCE(p_data->'shipping_address', '{}'::jsonb),
    p_data->>'internal_notes',
    COALESCE((p_data->>'artwork_approval_required')::boolean, true)
  ) RETURNING id INTO v_req_id;

  -- Insert variants
  IF p_data->'variants' IS NOT NULL AND jsonb_array_length(p_data->'variants') > 0 THEN
    FOR v_var IN SELECT * FROM jsonb_to_recordset(p_data->'variants') AS (color text, size text, quantity integer, notes text)
    LOOP
      INSERT INTO public.custom_request_variants (request_id, color, size, quantity, notes)
      VALUES (v_req_id, v_var.color, v_var.size, COALESCE(v_var.quantity, 1), v_var.notes);
    END LOOP;
  ELSE
    -- Default 1 variant matching primary specs
    INSERT INTO public.custom_request_variants (request_id, color, size, quantity)
    VALUES (v_req_id, COALESCE(p_data->>'primary_color', 'Jet Black'), COALESCE(p_data->>'primary_size', 'L'), COALESCE((p_data->>'total_quantity')::integer, 1));
  END IF;

  -- Insert placements
  IF p_data->'placements' IS NOT NULL AND jsonb_array_length(p_data->'placements') > 0 THEN
    FOR v_plc IN SELECT * FROM jsonb_to_recordset(p_data->'placements') AS (placement_location text, print_size text, custom_dimensions text, artwork_url text, artwork_key text, notes text)
    LOOP
      INSERT INTO public.custom_request_placements (request_id, placement_location, print_size, custom_dimensions, artwork_url, artwork_key, notes)
      VALUES (v_req_id, v_plc.placement_location, COALESCE(v_plc.print_size, 'medium'), v_plc.custom_dimensions, v_plc.artwork_url, v_plc.artwork_key, v_plc.notes);
    END LOOP;
  END IF;

  -- Insert files
  IF p_data->'files' IS NOT NULL AND jsonb_array_length(p_data->'files') > 0 THEN
    FOR v_file IN SELECT * FROM jsonb_to_recordset(p_data->'files') AS (file_type text, file_name text, file_url text, file_key text, file_size_bytes bigint, mime_type text, target_placement text)
    LOOP
      INSERT INTO public.custom_request_files (request_id, file_type, file_name, file_url, file_key, file_size_bytes, mime_type, target_placement)
      VALUES (v_req_id, COALESCE(v_file.file_type, 'artwork'), v_file.file_name, v_file.file_url, v_file.file_key, v_file.file_size_bytes, v_file.mime_type, v_file.target_placement);
    END LOOP;
  END IF;

  -- Initial Timeline event
  INSERT INTO public.custom_request_timeline (request_id, status, title, description, actor)
  VALUES (
    v_req_id,
    'pending_review',
    'Customisation Request Submitted',
    'Your custom apparel request has been registered and received by the TH3EE Tirupati Atelier studio team.',
    'customer'
  );

  RETURN jsonb_build_object(
    'success', true,
    'requestId', v_req_id,
    'requestNumber', v_req_num,
    'trackingToken', v_token,
    'status', 'pending_review'
  );
END;
$_$;



--
-- Name: update_order_fulfillment(text, text, text, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: project_admin
--

CREATE FUNCTION public.update_order_fulfillment(p_identifier text, p_status text, p_delivery_status text DEFAULT NULL::text, p_shipping_provider text DEFAULT NULL::text, p_tracking_number text DEFAULT NULL::text, p_tracking_url text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_updated_by text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_is_admin boolean := false;
  v_order record;
  v_db_status text;
  v_eff_delivery text;
  v_old_status text;
BEGIN
  -- Strict Server-Side Authorization Check
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION '403 Forbidden: Administrator authorization required to modify order fulfillment';
  END IF;

  -- Locate order by UUID or order_number
  SELECT * INTO v_order
  FROM public.orders
  WHERE id::text = p_identifier OR order_number = p_identifier
  LIMIT 1;

  IF v_order IS NULL THEN
    RETURN false;
  END IF;

  v_old_status := v_order.order_status;
  v_db_status := lower(replace(trim(p_status), ' ', '_'));
  IF v_db_status = 'in_production' THEN v_db_status := 'processing'; END IF;
  IF v_db_status = 'dispatched' THEN v_db_status := 'shipped'; END IF;

  v_eff_delivery := COALESCE(p_delivery_status, p_status);

  -- Update order record
  UPDATE public.orders
  SET order_status = v_db_status,
      delivery_status = v_eff_delivery,
      shipping_provider = COALESCE(p_shipping_provider, shipping_provider),
      tracking_number = COALESCE(p_tracking_number, tracking_number),
      tracking_url = COALESCE(p_tracking_url, tracking_url),
      delivery_notes = COALESCE(p_notes, delivery_notes),
      updated_at = now()
  WHERE id = v_order.id;

  -- Record milestone tracking event
  INSERT INTO public.order_tracking_events (
    order_id, status, title, message, carrier_name, tracking_number, tracking_url, created_by, created_at
  )
  VALUES (
    v_order.id,
    v_db_status,
    'Fulfillment Status: ' || p_status,
    COALESCE(p_notes, 'Order status updated by administrator.'),
    p_shipping_provider,
    p_tracking_number,
    p_tracking_url,
    COALESCE(p_updated_by, 'Atelier Administrator'),
    now()
  );

  -- Insert Audit Log
  INSERT INTO public.audit_logs (
    action,
    actor_id,
    actor_email,
    target_type,
    target_id,
    previous_value,
    new_value,
    verification_source,
    metadata
  )
  VALUES (
    'order_status_changed',
    auth.uid(),
    p_updated_by,
    'order',
    v_order.id::text,
    jsonb_build_object('order_status', v_old_status, 'delivery_status', v_order.delivery_status),
    jsonb_build_object('order_status', v_db_status, 'delivery_status', v_eff_delivery, 'tracking_number', p_tracking_number),
    'admin_console',
    jsonb_build_object('order_number', v_order.order_number)
  );

  RETURN true;
END;
$$;

CREATE FUNCTION public.validate_coupon_for_cart(p_coupon_code text, p_items jsonb DEFAULT '[]'::jsonb, p_subtotal numeric DEFAULT 0, p_customer_id uuid DEFAULT NULL::uuid, p_customer_email text DEFAULT NULL::text, p_guest_token text DEFAULT NULL::text, p_already_applied_codes text[] DEFAULT '{}'::text[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;

CREATE FUNCTION public.validate_coupon_for_customer(p_coupon_code text, p_subtotal numeric, p_customer_id uuid DEFAULT NULL::uuid, p_customer_email text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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
$$;


-- 6. INDEXES
CREATE INDEX coupon_category_restrictions_key_idx ON public.coupon_category_restrictions USING btree (lower(category_key));

CREATE INDEX coupon_link_visits_campaign_idx ON public.coupon_link_visits USING btree (campaign_id, visited_at DESC);

CREATE INDEX coupon_link_visits_code_idx ON public.coupon_link_visits USING btree (upper(coupon_code), visited_at DESC);

CREATE INDEX coupon_product_restrictions_product_idx ON public.coupon_product_restrictions USING btree (product_id);

CREATE INDEX coupon_redemptions_campaign_idx ON public.coupon_redemptions USING btree (campaign_id, redeemed_at DESC);

CREATE INDEX coupon_redemptions_coupon_status_idx ON public.coupon_redemptions USING btree (coupon_id, status, redeemed_at DESC);

CREATE INDEX coupon_redemptions_guest_idx ON public.coupon_redemptions USING btree (coupon_id, guest_identifier) WHERE (guest_identifier IS NOT NULL);

CREATE UNIQUE INDEX coupon_redemptions_order_coupon_uniq ON public.coupon_redemptions USING btree (order_id, coupon_id);

CREATE INDEX coupons_campaign_id_idx ON public.coupons USING btree (campaign_id);

CREATE INDEX coupons_category_id_idx ON public.coupons USING btree (category_id);

CREATE UNIQUE INDEX coupons_code_upper_uniq ON public.coupons USING btree (upper(TRIM(BOTH FROM code)));

CREATE INDEX coupons_visibility_active_idx ON public.coupons USING btree (visibility, is_active);

CREATE INDEX idx_audit_logs_action ON public.audit_logs USING btree (action);

CREATE INDEX idx_audit_logs_created_at ON public.audit_logs USING btree (created_at DESC);

CREATE INDEX idx_audit_logs_target ON public.audit_logs USING btree (target_type, target_id);

CREATE INDEX idx_categories_active ON public.categories USING btree (is_active, sort_order);

CREATE INDEX idx_categories_parent ON public.categories USING btree (parent_id);

CREATE INDEX idx_coupons_active ON public.coupons USING btree (is_active, code);

CREATE INDEX idx_custom_files_req ON public.custom_request_files USING btree (request_id);

CREATE INDEX idx_custom_placements_req ON public.custom_request_placements USING btree (request_id);

CREATE INDEX idx_custom_proofs_req ON public.custom_artwork_proofs USING btree (request_id);

CREATE INDEX idx_custom_quotes_req ON public.custom_quotations USING btree (request_id);

CREATE INDEX idx_custom_req_created ON public.custom_requests USING btree (created_at DESC);

CREATE INDEX idx_custom_req_customer_id ON public.custom_requests USING btree (customer_id);

CREATE INDEX idx_custom_req_number ON public.custom_requests USING btree (request_number);

CREATE INDEX idx_custom_req_status ON public.custom_requests USING btree (status);

CREATE INDEX idx_custom_req_token ON public.custom_requests USING btree (tracking_token);

CREATE INDEX idx_custom_timeline_req ON public.custom_request_timeline USING btree (request_id);

CREATE INDEX idx_custom_variants_req ON public.custom_request_variants USING btree (request_id);

CREATE INDEX idx_customers_email ON public.customers USING btree (email);

CREATE INDEX idx_customers_phone ON public.customers USING btree (phone);

CREATE INDEX idx_hero_slides_active ON public.hero_slides USING btree (is_active, sort_order);

CREATE INDEX idx_inventory_created ON public.inventory_movements USING btree (created_at);

CREATE INDEX idx_inventory_variant ON public.inventory_movements USING btree (variant_id);

CREATE INDEX idx_order_items_order ON public.order_items USING btree (order_id);

CREATE INDEX idx_order_tracking_events_created_at ON public.order_tracking_events USING btree (created_at);

CREATE INDEX idx_order_tracking_events_order_id ON public.order_tracking_events USING btree (order_id);

CREATE INDEX idx_orders_created ON public.orders USING btree (created_at);

CREATE INDEX idx_orders_customer ON public.orders USING btree (customer_id);

CREATE INDEX idx_orders_payment_status ON public.orders USING btree (payment_status);

CREATE INDEX idx_orders_status ON public.orders USING btree (order_status);

CREATE INDEX idx_payments_order ON public.payments USING btree (order_id);

CREATE INDEX idx_payments_order_id ON public.payments USING btree (order_id);

CREATE INDEX idx_payments_provider_order_id ON public.payments USING btree (provider_order_id);

CREATE INDEX idx_payments_status ON public.payments USING btree (status);

CREATE INDEX idx_products_category ON public.products USING btree (category_id);

CREATE INDEX idx_products_legacy_id ON public.products USING btree (legacy_id);

CREATE INDEX idx_products_published ON public.products USING btree (is_published);

CREATE INDEX idx_products_universe ON public.products USING btree (universe_id);

CREATE INDEX idx_reviews_product ON public.reviews USING btree (product_id, is_approved);

CREATE INDEX idx_site_events_created_at ON public.site_analytics_events USING btree (created_at DESC);

CREATE INDEX idx_site_events_event_type ON public.site_analytics_events USING btree (event_type);

CREATE INDEX idx_site_events_item_id ON public.site_analytics_events USING btree (item_id);

CREATE INDEX idx_site_events_session_id ON public.site_analytics_events USING btree (session_id);

CREATE INDEX idx_site_events_visitor_id ON public.site_analytics_events USING btree (visitor_id);

CREATE INDEX idx_variants_product ON public.product_variants USING btree (product_id);

CREATE INDEX idx_variants_stock ON public.product_variants USING btree (stock_quantity);

CREATE INDEX loyalty_stamps_cust_status_idx ON public.loyalty_stamps USING btree (customer_id, status, expires_at);

CREATE INDEX loyalty_stamps_email_status_idx ON public.loyalty_stamps USING btree (lower(customer_email), status, expires_at);

CREATE UNIQUE INDEX loyalty_stamps_order_id_unique ON public.loyalty_stamps USING btree (order_id) WHERE (order_id IS NOT NULL);

CREATE INDEX marketing_campaigns_source_idx ON public.marketing_campaigns USING btree (lower(COALESCE(source, ''::text)));


-- 7. TRIGGERS
CREATE TRIGGER orders_coupon_reversal_trigger AFTER UPDATE OF order_status, payment_status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.handle_order_coupon_reversal_trigger();


-- 8. ROW LEVEL SECURITY & POLICIES
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coupon_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coupon_category_restrictions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coupon_link_visits ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coupon_product_restrictions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.custom_artwork_proofs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.custom_quotations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.custom_request_files ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.custom_request_placements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.custom_request_timeline ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.custom_request_variants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.custom_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.loyalty_audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.loyalty_reward_claims ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.loyalty_stamps ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.order_tracking_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.site_analytics_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;


CREATE POLICY "Admin and partner insert tracking events" ON public.order_tracking_events FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Admin manage categories" ON public.categories TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage coupon categories" ON public.coupon_categories TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage coupon category restrictions" ON public.coupon_category_restrictions TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage coupon product restrictions" ON public.coupon_product_restrictions TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage coupon redemptions" ON public.coupon_redemptions TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage coupons" ON public.coupons TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage customers" ON public.customers TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage hero slides" ON public.hero_slides TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage inventory movements" ON public.inventory_movements TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage marketing campaigns" ON public.marketing_campaigns TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage order items" ON public.order_items TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage orders" ON public.orders TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage payments" ON public.payments TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage product variants" ON public.product_variants TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage products" ON public.products TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage reviews" ON public.reviews TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage store settings" ON public.store_settings TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin manage tracking events" ON public.order_tracking_events TO authenticated USING (public.is_th3ee_admin()) WITH CHECK (public.is_th3ee_admin());

CREATE POLICY "Admin read coupon link visits" ON public.coupon_link_visits FOR SELECT TO authenticated USING (public.is_th3ee_admin());

CREATE POLICY "Admins can view analytics events" ON public.site_analytics_events FOR SELECT USING (true);

CREATE POLICY "Anyone can record analytics events" ON public.site_analytics_events FOR INSERT WITH CHECK (true);

CREATE POLICY "Customers insert own profile" ON public.customers FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Customers read own coupon redemptions" ON public.coupon_redemptions FOR SELECT TO authenticated USING (((customer_id = auth.uid()) OR ((customer_email IS NOT NULL) AND (lower(customer_email) = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)))) OR public.is_th3ee_admin()));

CREATE POLICY "Customers read own loyalty stamps" ON public.loyalty_stamps FOR SELECT TO authenticated USING (((customer_id = auth.uid()) OR (lower(customer_email) = lower(( SELECT users.email
   FROM auth.users
  WHERE (users.id = auth.uid()))))));

CREATE POLICY "Customers read own order items" ON public.order_items FOR SELECT TO authenticated USING ((public.is_th3ee_admin() OR (EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = order_items.order_id) AND ((o.customer_id = auth.uid()) OR (lower(o.customer_email) = lower((auth.jwt() ->> 'email'::text))) OR (public.is_th3ee_delivery_partner() AND ((o.delivery_partner_id = auth.uid()) OR (o.delivery_partner_id IS NULL)))))))));

CREATE POLICY "Customers read own orders" ON public.orders FOR SELECT TO authenticated USING (((customer_id = auth.uid()) OR (lower(customer_email) = lower((auth.jwt() ->> 'email'::text))) OR public.is_th3ee_admin() OR (public.is_th3ee_delivery_partner() AND ((delivery_partner_id = auth.uid()) OR (delivery_partner_id IS NULL)))));

CREATE POLICY "Customers read own profile" ON public.customers FOR SELECT TO authenticated USING ((auth_user_id = auth.uid()));

CREATE POLICY "Customers read own reward claims" ON public.loyalty_reward_claims FOR SELECT TO authenticated USING (((customer_id = auth.uid()) OR (lower(customer_email) = lower(( SELECT users.email
   FROM auth.users
  WHERE (users.id = auth.uid()))))));

CREATE POLICY "Customers update own profile" ON public.customers FOR UPDATE TO authenticated USING ((auth_user_id = auth.uid())) WITH CHECK ((auth_user_id = auth.uid()));

CREATE POLICY "Customers view own payments" ON public.payments FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = payments.order_id) AND ((o.customer_id = auth.uid()) OR (lower(o.customer_email) = lower((auth.jwt() ->> 'email'::text))))))));

CREATE POLICY "Public access to custom_artwork_proofs" ON public.custom_artwork_proofs USING (true) WITH CHECK (true);

CREATE POLICY "Public access to custom_quotations" ON public.custom_quotations USING (true) WITH CHECK (true);

CREATE POLICY "Public access to custom_request_files" ON public.custom_request_files USING (true) WITH CHECK (true);

CREATE POLICY "Public access to custom_request_placements" ON public.custom_request_placements USING (true) WITH CHECK (true);

CREATE POLICY "Public access to custom_request_timeline" ON public.custom_request_timeline USING (true) WITH CHECK (true);

CREATE POLICY "Public access to custom_request_variants" ON public.custom_request_variants USING (true) WITH CHECK (true);

CREATE POLICY "Public access to custom_requests" ON public.custom_requests USING (true) WITH CHECK (true);

CREATE POLICY "Public create order items" ON public.order_items FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Public create orders" ON public.orders FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Public insert coupon link visits" ON public.coupon_link_visits FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Public read active categories" ON public.categories FOR SELECT TO anon, authenticated USING ((is_active = true));

CREATE POLICY "Public read active coupons" ON public.coupons FOR SELECT TO anon, authenticated USING (((is_active = true) AND (visibility = 'public'::text)));

CREATE POLICY "Public read active hero slides" ON public.hero_slides FOR SELECT TO anon, authenticated USING ((is_active = true));

CREATE POLICY "Public read approved reviews" ON public.reviews FOR SELECT TO anon, authenticated USING ((is_approved = true));

CREATE POLICY "Public read coupon categories" ON public.coupon_categories FOR SELECT TO anon, authenticated USING ((is_active = true));

CREATE POLICY "Public read product variants" ON public.product_variants FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read public coupon category restrictions" ON public.coupon_category_restrictions FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM public.coupons c
  WHERE ((c.id = coupon_category_restrictions.coupon_id) AND (c.is_active = true) AND (c.visibility = 'public'::text)))));

CREATE POLICY "Public read public coupon product restrictions" ON public.coupon_product_restrictions FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM public.coupons c
  WHERE ((c.id = coupon_product_restrictions.coupon_id) AND (c.is_active = true) AND (c.visibility = 'public'::text)))));

CREATE POLICY "Public read public store settings" ON public.store_settings FOR SELECT TO anon, authenticated USING ((is_public = true));

CREATE POLICY "Public read published products" ON public.products FOR SELECT TO anon, authenticated USING ((is_published = true));

CREATE POLICY "Public record payments" ON public.payments FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Public service role loyalty audit" ON public.loyalty_audit_logs TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public service role loyalty claims" ON public.loyalty_reward_claims TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public service role loyalty stamps" ON public.loyalty_stamps TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public update order payment" ON public.orders FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public view tracking events" ON public.order_tracking_events FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY admin_users_read_self ON public.admin_users FOR SELECT TO authenticated USING ((user_id = auth.uid()));

CREATE POLICY audit_logs_admin_read ON public.audit_logs FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.admin_users
  WHERE ((admin_users.user_id = auth.uid()) AND (admin_users.role = 'admin'::text) AND (admin_users.is_active = true)))));

CREATE POLICY audit_logs_system_insert ON public.audit_logs FOR INSERT TO anon, authenticated WITH CHECK (true);

