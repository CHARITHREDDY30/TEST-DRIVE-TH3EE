# TH3EE — Functions, Triggers & Edge Functions Report (Phase 2)

---

## 1. PostgreSQL Functions & Triggers (Migrated in SQL)

All **70 PostgreSQL functions** and **36 triggers** from `public` are preserved in `supabase/migrations/20261209000001_public_schema_and_logic.sql`, with `OWNER TO project_admin` stripped for Supabase compatibility:

- **Orders & Payments:** `ensure_customer`, `confirm_order_payment`, `record_order_tracking_event`, `get_order_by_identifier`, `admin_get_orders`, `admin_update_order_fulfillment`, `delete_order_admin`.
- **Coupons & Campaigns:** `compute_coupon_eligible_amounts` (fixed without `p.sku`), `validate_coupon_for_cart` (IST-inclusive expiry), `validate_coupon_for_customer`, `get_public_available_coupons`, `commit_coupon_redemption`, `get_coupon_analytics_report`, `record_coupon_link_visit`.
- **Custom Apparel System:** `submit_customisation_request`, `get_custom_request_by_token`, `get_customer_custom_requests`, `get_all_custom_requests_admin`, `admin_create_custom_quotation`, `customer_accept_custom_quotation`, `customer_request_quotation_changes`.
- **Loyalty & Analytics:** Loyalty stamp/reward RPCs, `get_analytics_dashboard`, and `updated_at` / audit triggers.

---

## 2. Supabase Edge Functions (Ported to Deno + `@supabase/supabase-js@2`)

| Function | Path | Purpose | Status |
|---|---|---|---|
| `razorpay-checkout` | `supabase/functions/razorpay-checkout/index.ts` | Delivery calculation, coupon validation, server-side order creation, Live Razorpay order API, HMAC payment verification, custom order creation & Razorpay webhooks | **Code Ported (Ready to Deploy)** |
| `r2-upload` | `supabase/functions/r2-upload/index.ts` | Authenticated/Admin image & artwork uploads to Cloudflare R2 (`@aws-sdk/client-s3`) | **Code Ported (Ready to Deploy)** |
| `social-preview` | `supabase/functions/social-preview/index.ts` | Dynamic OpenGraph product preview HTML generator | **Code Ported (Ready to Deploy)** |
