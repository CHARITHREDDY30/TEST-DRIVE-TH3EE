# TH3EE — InsForge Dependency Map (Phase 1 Audit)

This document catalogs every place in the TH3EE frontend (`src/`) and backend (`functions/`) that depends on `@insforge/sdk`, InsForge URLs, InsForge Auth, InsForge Edge Functions, or InsForge-specific environment variables.

---

## 1. SDK & Client Initialization

- **`package.json`:** `"@insforge/sdk": "^1.5.2"`
- **`src/lib/insforge.ts`:**
  - Initializes `insforge = createClient({ baseUrl, anonKey })`.
  - Reads `import.meta.env.VITE_INSFORGE_URL` (hardcoded fallback: `https://28fmr484.ap-southeast.insforge.app`).
  - Reads `import.meta.env.VITE_INSFORGE_ANON_KEY` (hardcoded fallback anon key present in source).
  - Exports `isInsForgeConfigured()`.
- **`src/vite-env.d.ts`:** Declares `VITE_INSFORGE_URL` and `VITE_INSFORGE_ANON_KEY`.

---

## 2. Frontend Service Layer Dependencies (`src/services/*`)

All 17 service files below (plus `src/lib/insforge.ts`, `src/lib/errorHandler.ts`, and 3 direct components) import or reference InsForge:

| File | InsForge APIs Used | Purpose |
|---|---|---|
| `src/services/auth.service.ts` | `insforge.auth` (`onAuthStateChange`, `getCurrentUser`, `signUp`, `signInWithPassword`, `signInWithOAuth`, `verifyEmail`, `resendVerificationEmail`, `sendResetPasswordEmail`, `resetPassword`, `signOut`, `setProfile`), `insforge.database.from('customers')` | Customer & Admin login, signup, OTP/email verification, password reset, OAuth, profile updates |
| `src/services/products.service.ts` | `insforge.database.from('products')` | Catalog reads, slug lookup, product upsert/delete |
| `src/services/categories.service.ts` | `insforge.database.from('categories')` | Category/universe CRUD |
| `src/services/orders.service.ts` | `insforge.database.from('orders' | 'order_items' | 'customers')`, `.rpc('ensure_customer' | 'record_order_tracking_event' | 'commit_coupon_redemption' | 'get_order_by_identifier' | 'admin_get_orders' | 'admin_update_order_fulfillment' | 'confirm_order_payment')` | Order creation, tracking, admin fulfillment |
| `src/services/razorpay.service.ts` | `insforge.functions.invoke('razorpay-checkout')`, `insforge.database.from('orders')`, `.rpc('ensure_customer' | 'confirm_order_payment' | 'record_order_tracking_event')` | Payment initialization, verification, DB fallback |
| `src/services/coupons.service.ts` | `insforge.database.from('coupons' | 'coupon_categories' | 'coupon_redemptions' | 'coupon_product_restrictions' | 'coupon_category_restrictions' | 'marketing_campaigns' | 'products')`, `.rpc('get_public_available_coupons' | 'validate_coupon_for_cart' | 'validate_coupon_for_customer' | 'get_coupon_analytics_report' | 'record_coupon_link_visit')`, `insforge.auth.getCurrentUser()` | Public offers, cart coupon validation, admin coupon engine & analytics |
| `src/services/customer.service.ts` | `insforge.database.from('customers' | 'orders')`, `.rpc('ensure_customer')`, `insforge.auth.getCurrentUser()` | Customer profile, addresses, order history |
| `src/services/customise.service.ts` | `insforge.database.from('store_settings' | 'custom_requests')`, `.rpc(...)` | Custom apparel requests, quotes, proofs |
| `src/services/loyalty.service.ts` | `insforge.database.from(...)`, `.rpc(...)` | Loyalty stamps, boarding pass, reward claims |
| `src/services/analytics.service.ts` | `insforge.database.from('site_analytics_events')`, `.rpc(...)` | Telemetry event ingestion & dashboard metrics |
| `src/services/reports.service.ts` | `insforge.database.rpc(...)` | Admin sales & performance reporting |
| `src/services/settings.service.ts` | `insforge.database.from('store_settings')` | Brand config & global settings |
| `src/services/delivery.service.ts` | `insforge.database.from('store_settings')` | Delivery fee rules & distance bands |
| `src/services/hero.service.ts` | `insforge.database.from('hero_slides' | 'store_settings')` | Homepage hero banners |
| `src/services/sizing.service.ts` | `insforge.database.from('store_settings')` | Size charts & fit finder config |
| `src/services/pincode.service.ts` | `insforge.functions.invoke('razorpay-checkout')` (`action: 'calculate-delivery'`) | Server-side PIN distance & shipping fee calculation |
| `src/services/upload.service.ts` | `insforge.functions.invoke('r2-upload')` | Image uploads to Cloudflare R2 |
| `src/lib/errorHandler.ts` | Inspects InsForge SDK error shapes | Error formatting |

---

## 3. Direct Component Dependencies

- **`src/App.tsx`:** Imports `insforge`, `authService`, `productsService`, `settingsService`, `ordersService`. Checks `authService.isConfigured()` for Admin login (`admin_users`). Contains a fallback storage URL template `https://28fmr484.ap-southeast.insforge.app/api/storage/buckets/custom-artwork/objects/${objectKey}`.
- **`src/components/admin/AdminOrdersManager.tsx`:** Calls `insforge.database` for order status updates/queries.
- **`src/components/customise/CustomOrderTrackingView.tsx`:** Dynamically imports `insforge` (`../../lib/insforge`) to invoke `razorpay-checkout` (`action: 'create-custom-order'`).
- **`src/components/delivery/DeliveryPartnerView.tsx`:** Uses `insforge` for delivery partner order lookup/status updates.
- **`src/components/loyalty/LoyaltyClubCard.tsx`:** Uses `insforge` for loyalty pass state.

---

## 4. Edge Functions (`functions/*`)

All 3 Deno edge functions import `npm:@insforge/sdk` (`createClient`):
1. **`functions/razorpay-checkout/index.ts`:** Uses `INSFORGE_BASE_URL`, `ANON_KEY`, `edgeFunctionToken`, `client.database.from(...)`, `.rpc(...)`, and `RAZORPAY_*` secrets.
2. **`functions/r2-upload/index.ts`:** Uses `INSFORGE_BASE_URL`, `edgeFunctionToken`, `client.auth.getCurrentUser()`, and `client.database.from('admin_users')` before writing to Cloudflare R2.
3. **`functions/social-preview/index.ts`:** Uses `INSFORGE_BASE_URL` / `INSFORGE_ANON_KEY` to query `products` for OpenGraph HTML.

---

## 5. InsForge Features NOT Used (Safe to Drop)

- **InsForge Realtime (`insforge.realtime`):** 0 usages in `src/`.
- **InsForge Storage (`insforge.storage`):** 0 usages in `src/` (`r2-upload` writes to Cloudflare R2; `storage.objects` in DB is empty).
- **InsForge Compute / Schedules / Memory:** 0 usages.
