# TH3EE — RLS & Security Report (Phase 2)

---

## 1. Row-Level Security Coverage

- **33 tables** have `ENABLE ROW LEVEL SECURITY` in `20261209000001_public_schema_and_logic.sql`.
- **61 RLS policies** are preserved across `public.*` tables.
- Standard Supabase role grants (`anon`, `authenticated`, `service_role`) are defined in `20261209000002_supabase_grants_and_roles.sql`.

---

## 2. Key Security Controls Preserved

1. **Admin Isolation:** Admin-only tables and write policies check `public.admin_users` via `auth.uid()` (`is_admin()` helper).
2. **Customer Data Isolation:** `customers`, `orders`, `order_items`, and `payments` restrict customer reads to rows matching `auth.uid()` (via `customers.auth_user_id`), while guest order tracking uses dedicated `SECURITY DEFINER` RPCs (`get_order_by_identifier`) scoped by order number + phone/email.
3. **Coupon Security:** Private coupons (`visibility = 'private'`) are excluded from `get_public_available_coupons`; server-side `validate_coupon_for_cart` and `razorpay-checkout` recalculate all discounts and shipping fees authoritatively.
4. **Edge Function Secret Isolation:** Razorpay secrets (`RAZORPAY_LIVE_KEY_SECRET`, `RAZORPAY_LIVE_WEBHOOK_SECRET`) and Cloudflare R2 keys (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) remain strictly server-side in Supabase Edge Function Secrets (`supabase/.env.example`).
5. **`r2-upload` Authorization:** Catalog uploads require a valid Supabase Auth JWT belonging to an active `admin_users` record.
