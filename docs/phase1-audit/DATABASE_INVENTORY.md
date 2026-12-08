# TH3EE — Complete Database Inventory (Phase 1 Audit)

**Source Backup:** `20261208_071139.sql.gz` (uploaded as `TH3EE_DATA_BASE_BACKUP.gz`)  
**PostgreSQL Version:** `15.18 (Debian 15.18-1.pgdg13+1)`  
**Total Schemas:** `13` (`auth`, `compute`, `deployments`, `email`, `functions`, `memory`, `monitoring`, `payments`, `public`, `realtime`, `schedules`, `storage`, `system`)  
**Total Tables:** `82` | **Functions:** `70` | **Triggers:** `36` | **RLS Tables:** `33` | **Policies:** `61` | **Indexes:** `157` | **Views:** `0`

**Extensions Installed:**
- `pg_cron` (`pg_catalog`)
- `http` (`public`)
- `pg_stat_statements` (`monitoring`)
- `pgcrypto` (`public`)
- `vector` (`public`)

---

## 1. Application Tables (`public` schema — 32 tables)

| Schema | Table | Records | Purpose | Key Relationships | Key Dependencies (Functions / Triggers) | Migration Status |
|---|---|---:|---|---|---|---:|
| `public` | `admin_users` | 1 | Admin role registry | `user_id -> auth.users(id)` | `is_admin()`, `r2-upload`, Admin login check | **Migrate (Application)** |
| `public` | `audit_logs` | 12 | Application admin/system audit trail | `actor_id` (logical user ref) | Trigger/RPC logging | **Migrate (Application)** |
| `public` | `categories` | 39 | Product categories, universes & subcategories | Self/product refs | `categories.service.ts` | **Migrate (Application)** |
| `public` | `coupon_categories` | 11 | Marketing categories (`General`, `Instagram`, `Influencer`, etc.) | Referenced by `coupons.category_id` | `coupons.service.ts` | **Migrate (Application)** |
| `public` | `coupon_category_restrictions` | 0 | Category-level coupon applicability rules | `coupon_id -> coupons(id)` | `compute_coupon_eligible_amounts`, `get_public_available_coupons` | **Migrate (Application)** |
| `public` | `coupon_link_visits` | 0 | Promo link (`?coupon=CODE`) attribution tracking | `coupon_id -> coupons(id)` | `record_coupon_link_visit` | **Migrate (Application)** |
| `public` | `coupon_product_restrictions` | 2 | Product-level coupon applicability rules | `coupon_id -> coupons(id)`, `product_id -> products(id)` | `compute_coupon_eligible_amounts`, `get_public_available_coupons` | **Migrate (Application)** |
| `public` | `coupon_redemptions` | 0 | Per-customer/guest coupon usage ledger | `coupon_id -> coupons(id)`, `order_id -> orders(id)`, `customer_id -> customers(id)` | `commit_coupon_redemption`, `validate_coupon_for_cart` | **Migrate (Application)** |
| `public` | `coupons` | 2 | Coupon definitions (`ENE1911`, `ACR20`) | `category_id -> coupon_categories(id)`, `campaign_id -> marketing_campaigns(id)` | `validate_coupon_for_cart`, `get_public_available_coupons`, `get_coupon_analytics_report` | **Migrate (Application)** |
| `public` | `custom_artwork_proofs` | 0 | Admin digital proofs for custom requests | `request_id -> custom_requests(id)` | `customise.service.ts` RPCs | **Migrate (Application)** |
| `public` | `custom_quotations` | 0 | Itemised price quotes for custom orders | `request_id -> custom_requests(id)` | `admin_create_custom_quotation`, `customer_accept_custom_quotation` | **Migrate (Application)** |
| `public` | `custom_request_files` | 0 | Uploaded artwork/reference files for custom requests | `request_id -> custom_requests(id)` | `submit_customisation_request` | **Migrate (Application)** |
| `public` | `custom_request_placements` | 0 | Print placement specs (front/back/sleeve) | `request_id -> custom_requests(id)` | `submit_customisation_request` | **Migrate (Application)** |
| `public` | `custom_request_timeline` | 0 | Status history for custom orders | `request_id -> custom_requests(id)` | Custom order RPCs | **Migrate (Application)** |
| `public` | `custom_request_variants` | 0 | Color/size/qty breakdown for custom requests | `request_id -> custom_requests(id)` | `submit_customisation_request` | **Migrate (Application)** |
| `public` | `custom_requests` | 0 | Custom apparel / DTF orders | `customer_id -> customers(id)`, `converted_order_id -> orders(id)` | `submit_customisation_request`, `get_custom_request_by_token`, `get_all_custom_requests_admin` | **Migrate (Application)** |
| `public` | `customers` | 16 | Customer profiles, phones, loyalty metadata | `auth_user_id -> auth.users(id)` | `ensure_customer`, `orders.customer_id` | **Migrate (Application)** |
| `public` | `hero_slides` | 3 | Homepage hero carousel banners | None | `hero.service.ts` | **Migrate (Application)** |
| `public` | `inventory_movements` | 0 | Stock adjustment ledger | `product_id -> products(id)`, `variant_id -> product_variants(id)` | Inventory triggers / RPCs | **Migrate (Application)** |
| `public` | `loyalty_audit_logs` | 0 | Loyalty stamp/reward audit trail | `customer_id -> customers(id)` | Loyalty RPCs | **Migrate (Application)** |
| `public` | `loyalty_reward_claims` | 0 | Redeemed loyalty rewards | `customer_id -> customers(id)` | Loyalty RPCs | **Migrate (Application)** |
| `public` | `loyalty_stamps` | 0 | Customer loyalty stamp balances | `customer_id -> customers(id)` | Loyalty RPCs | **Migrate (Application)** |
| `public` | `marketing_campaigns` | 0 | Influencer/campaign metadata | Referenced by `coupons.campaign_id` | `coupons.service.ts` | **Migrate (Application)** |
| `public` | `order_items` | 4 | Line items for each order | `order_id -> orders(id)`, `product_id -> products(id)`, `variant_id -> product_variants(id)` | `orders.service.ts`, `razorpay-checkout` | **Migrate (Application)** |
| `public` | `order_tracking_events` | 8 | Order status timeline milestones | `order_id -> orders(id)` | `record_order_tracking_event`, `get_order_by_identifier` | **Migrate (Application)** |
| `public` | `orders` | 4 | Customer orders (totals, shipping, payment & fulfillment status) | `customer_id -> customers(id)` | `confirm_order_payment`, `get_order_by_identifier`, `admin_get_orders` | **Migrate (Application)** |
| `public` | `payments` | 3 | Application payment ledger linked to Razorpay | `order_id -> orders(id)` | `confirm_order_payment` | **Migrate (Application)** |
| `public` | `product_variants` | 10 | Size/color SKUs & `stock_quantity` (all 10 belong to `SALAAR`) | `product_id -> products(id)` | `products.service.ts`, `inventory_movements` | **Migrate (Application)** |
| `public` | `products` | 12 | Storefront product catalog | `category_id -> categories(id)` | `products.service.ts`, `coupon_product_restrictions`, `order_items` | **Migrate (Application)** |
| `public` | `reviews` | 0 | Product reviews | `product_id -> products(id)` | `products` / `reviews` queries | **Migrate (Application)** |
| `public` | `site_analytics_events` | 672 | Page views, clicks, cart & conversion telemetry | `customer_id` | `analytics.service.ts`, `get_analytics_dashboard` | **Migrate (Application)** |
| `public` | `store_settings` | 5 | JSONB config (`coupon_stacking`, `store_brand`, `product_size_charts`, `delivery_settings`, `hero_slides`) | None | `settings.service.ts`, `delivery.service.ts`, `sizing.service.ts` | **Migrate (Application)** |

*(Total `public` tables = 32: 10 populated, 22 empty.)*

---

## 2. Platform-Specific Tables (InsForge Internal Schemas — 50 tables across 12 schemas)

**Do NOT blindly import these schemas into Supabase.** Extract only required auth/user records and payment reconciliation references.

| Schema | Table | Records | Purpose | Migration Status |
|---|---|---:|---|---|
| `auth` | `config` | 1 | InsForge auth configuration | **Platform (Rebuild in Supabase Auth)** |
| `auth` | `custom_oauth_configs` | 0 | Custom OAuth providers | **Platform (Ignore)** |
| `auth` | `email_otps` | 13 | Ephemeral OTP/verification codes | **Platform (Do Not Migrate)** |
| `auth` | `oauth_configs` | 3 | OAuth config (`google`, `github`, `facebook`) | **Platform (Reconfigure in Supabase)** |
| `auth` | `user_providers` | 7 | OAuth provider linkages | **Migrate selectively to `auth.identities`** |
| `auth` | `users` | 17 | User accounts, password hashes, verification flags | **Migrate selectively to Supabase `auth.users`** |
| `compute` | `services` | 0 | InsForge compute containers | **Platform (Ignore)** |
| `deployments` | `files`, `runs` | 0, 0 | InsForge frontend deployment metadata | **Platform (Ignore)** |
| `email` | `config` | 1 | SMTP settings (`enabled = false`, no custom host) | **Platform (Configure SMTP in Supabase)** |
| `email` | `templates` | 5 | Auth email templates (verification, reset, OTP) | **Platform (Recreate in Supabase)** |
| `functions` | `definitions` | 2 | Edge function metadata (`razorpay-checkout`, `r2-upload`) | **Platform (Deploy to Supabase Edge Functions)** |
| `functions` | `deployments` | 25 | Deployment history | **Platform (Ignore)** |
| `memory` | `memories` | 0 | InsForge agent memory | **Platform (Ignore)** |
| `payments` | `provider_connections` | 2 | Razorpay `test` (unconfigured) & `live` (connected) | **Platform (Reconfigure in Edge Function env)** |
| `payments` | `razorpay_items` | 1 | Synced Razorpay item mirror | **Platform (Reference only)** |
| `payments` | `transactions` | 19 | Razorpay transaction mirror (`13` test succeeded, `3` live succeeded, `3` live failed) | **Archive / Reference** |
| `payments` | `webhook_events` | 28 | Razorpay webhook ledger (`15` live, `13` test; `25` processed, `3` ignored) | **Archive / Reference** |
| `payments` | `customer_mappings`, `customers`, `razorpay_orders`, `razorpay_plans`, `razorpay_subscriptions`, `stripe_*` (7 tables) | 0 | Unused InsForge managed payment mirrors | **Platform (Ignore)** |
| `realtime` | `channels`, `config`, `messages` | 0, 1, 0 | InsForge realtime config (unused by TH3EE) | **Platform (Ignore)** |
| `schedules` | `config`, `job_logs`, `jobs` | 1, 0, 0 | InsForge cron schedules | **Platform (Ignore)** |
| `storage` | `buckets` | 2 | `avatars` (public), `custom-artwork` (public) | **Recreate in Supabase Storage or R2** |
| `storage` | `config`, `object_tags`, `objects`, `s3_access_keys` | 1, 0, 0, 0 | InsForge storage internals (`objects` is empty) | **Platform (Ignore)** |
| `system` | `audit_logs` (2,790), `custom_migrations` (32), `database_config` (1), `mcp_usage` (2,835), `migrations` (68), `secrets` (23), `advisor_*` (3), `database_backups` (0) | 5,749 | InsForge platform internals & secret metadata | **Platform (Do Not Import; secrets must be rotated/re-entered in Supabase)** |
