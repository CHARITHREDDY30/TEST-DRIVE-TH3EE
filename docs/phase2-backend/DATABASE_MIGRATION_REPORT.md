# TH3EE — Database Migration Report (Phase 2)

**Source Backup:** `20261208_071139.sql.gz` (PostgreSQL 15.18)  
**Target:** Supabase PostgreSQL 15+ (`public` schema only)

---

## 1. Schema Extraction & Sanitization

Using `extract_supabase_sql.py`, we extracted all `public` schema objects from the verified InsForge dump into:
- [20261209000001_public_schema_and_logic.sql](file:///c:/Users/Charith/OneDrive/Desktop/1%20DEPLOY/th3ee-deploy/supabase/migrations/20261209000001_public_schema_and_logic.sql) (`161,585` bytes, `315` DDL blocks)
- [20261209000002_supabase_grants_and_roles.sql](file:///c:/Users/Charith/OneDrive/Desktop/1%20DEPLOY/th3ee-deploy/supabase/migrations/20261209000002_supabase_grants_and_roles.sql)

### Sanitization Applied
- Excluded all 12 InsForge platform schemas (`auth` internal config/OTPs, `compute`, `deployments`, `email`, `functions`, `memory`, `monitoring`, `payments` mirrors, `realtime`, `schedules`, `storage`, `system`).
- Stripped `OWNER TO project_admin;` statements so DDL executes cleanly under Supabase's `postgres` role.
- Enabled `pgcrypto` under `extensions` schema.

---

## 2. Tables Ready for Migration (`32` `public` tables)

| Group | Tables | Source Rows | Status |
|---|---|---:|---|
| **Catalog & Store** | `products` (12), `product_variants` (10), `categories` (39), `hero_slides` (3), `store_settings` (5), `reviews` (0), `inventory_movements` (0) | 69 | DDL extracted; data script ready |
| **Customers & Admin** | `customers` (16), `admin_users` (1) | 17 | DDL extracted; data script ready |
| **Orders & Payments** | `orders` (4), `order_items` (4), `order_tracking_events` (8), `payments` (3) | 19 | DDL extracted; data script ready |
| **Coupons & Marketing** | `coupons` (2), `coupon_categories` (11), `coupon_product_restrictions` (2), `coupon_category_restrictions` (0), `coupon_redemptions` (0), `coupon_link_visits` (0), `marketing_campaigns` (0) | 15 | DDL extracted; data script ready |
| **Custom Orders** | `custom_requests` (0), `custom_request_variants` (0), `custom_request_placements` (0), `custom_request_files` (0), `custom_quotations` (0), `custom_artwork_proofs` (0), `custom_request_timeline` (0) | 0 | DDL extracted |
| **Loyalty & Telemetry** | `loyalty_stamps` (0), `loyalty_reward_claims` (0), `loyalty_audit_logs` (0), `audit_logs` (12), `site_analytics_events` (672) | 684 | DDL extracted; data script ready |

---

## 3. Execution Status (Verified on `hrypzwhseostkwgvsrrv`)

- **Schema & RLS Migration (`supabase db push`):** **Completed & Verified** on `TH3EE_BACKEND_AF` (`hrypzwhseostkwgvsrrv`, PostgreSQL 17.12).
- **Auth & Public Data Import:** **Completed & Verified** (`17` `auth.users`, `1` `admin_users`, `16` `customers`, `12` `products`, `10` `product_variants`, `39` `categories`, `4` `orders`, `4` `order_items`, `8` `order_tracking_events`, `3` `payments`, `2` `coupons`, `11` `coupon_categories`, `2` `coupon_product_restrictions`, `3` `hero_slides`, `5` `store_settings`, `12` `audit_logs`, `672` `site_analytics_events` — 100% 1:1 match with backup).
- **RPC Verification:** `public.get_public_available_coupons(...)` executed cleanly on PostgreSQL 17.12.
