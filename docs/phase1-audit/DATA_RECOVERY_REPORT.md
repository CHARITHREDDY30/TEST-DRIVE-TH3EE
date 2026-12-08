# TH3EE — Data Recovery & Business Continuity Report (Phase 1 Audit)

**Backup Analyzed:** `20261208_071139.sql.gz` (`520,893` bytes compressed / `2,959,735` bytes extracted SQL, gzip CRC verified)  
**PII & Secret Protection:** All customer names, emails, phones, street addresses, password hashes, tokens, and API secrets are intentionally omitted from this report.

---

## 1. Customer Orders & Payment Reconciliation (4 Orders)

All **4 orders** present in `public.orders` were inspected and cross-checked against `public.order_items`, `public.payments`, `public.order_tracking_events`, and `payments.transactions`:

| Order Number | Created (UTC) | Order Status | Payment Status | Subtotal (₹) | Shipping (₹) | Total (₹) | Order Items | `public.payments` Linked | Razorpay Order / Payment IDs |
|---|---|---|---|---:|---:|---:|---:|---|---|
| `TH3EE-MWHY6MVB-3816` | `2026-11-15 14:46` | `confirmed` | `paid` | 549.00 | 49.00 | 598.00 | 1 (`Varanasi - Title Drop`) | Yes (`paid`, ₹598.00) | Both present |
| `TH3EE-MWIVHUMD-9521` | `2026-11-16 06:18` | `confirmed` | `paid` | 549.00 | 49.00 | 598.00 | 1 (`Varanasi - Title Drop`) | Yes (`paid`, ₹598.00) | Both present |
| `TH3EE-MWMELIAS-8888` | `2026-11-18 17:37` | `packed` | `paid` | 549.00 | 49.00 | 598.00 | 1 (`Varanasi - Title Drop`) | Yes (`paid`, ₹598.00) | Both present |
| `TH3EE-MXEBY7IC-7320` | `2026-12-08 06:40` | `pending` | `pending` | 649.00 | 49.00 | 698.00 | 1 (`CAPTAIN AMERICA - I CAN DO THIS ALL DAY`) | No (pending) | Order ID present; Payment ID absent |

### Key Continuity Findings on Orders & Payments
1. **All 4 orders have intact line items (`public.order_items`: 4 rows)** and **8 tracking milestones (`public.order_tracking_events`: 8 rows)**.
2. **All 3 paid orders reconcile 1:1** with `public.payments` (3 rows, all `paid` via `razorpay` with both `provider_order_id` and `provider_payment_id` recorded) and `payments.transactions` (`3` `live|succeeded` rows).
3. **Order #4 (`TH3EE-MXEBY7IC-7320`) is `pending`** (`2026-12-08 06:40 UTC`) with a `razorpay_order_id` but no `razorpay_payment_id`. **Action Required:** Reconcile `TH3EE-MXEBY7IC-7320` in the **Razorpay Live Dashboard** before marking it cancelled or confirmed.
4. **`order_items.product_id` is `NULL` on all 4 rows** because the frontend passes `legacy_id`; `product_name`, `sku`, `unit_price`, `quantity`, and `line_total` are all intact.

---

## 2. Customer & Admin Account Continuity

- **`auth.users`: 17 accounts** (`11` with password hashes, `6` OAuth-only; `16` email-verified).
- **`auth.user_providers`: 7 rows** (OAuth links for Google/GitHub/Facebook).
- **`public.customers`: 16 rows** (`14` linked to `auth_user_id`; `8` have phone numbers). All 4 orders have `customer_id` populated.
- **`public.admin_users`: 1 active admin record** (`role = 'admin'`, `is_active = true`, linked via `user_id` to `auth.users`).

---

## 3. Product Catalog & Inventory Recovery

- **`public.products`: 12 products** (all `is_published = true`, `in_stock = true`).
  - **100% of product image URLs point to Cloudflare R2** (`https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev`), independent of InsForge.
- **`public.categories`: 39 rows** (universes/categories/subcategories intact).
- **`public.product_variants`: 10 rows** — All 10 variant rows (`stock_quantity` `6–40`) belong exclusively to **`SALAAR`** (`60ca5a69-b043-5510-864f-daa688440256`). The other 11 products have **no `product_variants` rows** in the DB (they rely on `in_stock = true` + `available_sizes`).
- **`public.inventory_movements`: 0 rows.**

---

## 4. Coupons, Store Settings & Analytics

- **`public.coupons`: 2 rows** (`ENE1911` public/products, `ACR20` private/products), **`public.coupon_product_restrictions`: 2 rows**, **`public.coupon_categories`: 11 rows**, **`public.coupon_redemptions`: 0 rows**.
- **`public.store_settings`: 5 rows** (`coupon_stacking`, `store_brand`, `product_size_charts`, `delivery_settings`, `hero_slides`) + **`public.hero_slides`: 3 rows**.
- **`public.site_analytics_events`: 672 rows**.

---

## 5. Missing / Empty Data Discrepancies vs Initial Observations

| Item | Initial Observation | Actual Backup (`20261208_071139.sql.gz`) | Risk / Impact |
|---|---:|---:|---|
| `public.custom_requests` (& 6 child tables) | 24 custom requests | **0 rows** | No custom request or artwork proof rows exist in this backup; check if an earlier export/branch exists, otherwise tables migrate empty cleanly. |
| `public.reviews` | 680 reviews | **0 rows** | `site_analytics_events` has **672** rows (likely confused with reviews in initial notes). |
| `storage.objects` | N/A | **0 rows** | `storage.buckets` has `avatars` & `custom-artwork`, but `storage.objects` is empty; uploaded assets live in **Cloudflare R2**. |
| Loyalty tables (`loyalty_stamps`, `loyalty_reward_claims`, `loyalty_audit_logs`) | N/A | **0 rows** | No loyalty stamp transactions recorded yet. |
