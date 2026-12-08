# TH3EE — System Architecture (Phase 1 Audit)

**Audit Date:** 2026-12-09  
**Scope:** Read-only technical audit of the existing TH3EE storefront, backend, database backup (`20261208_071139.sql.gz`), and external integrations.

---

## 1. High-Level Architecture Overview

TH3EE operates as a **React + TypeScript Single-Page Application (SPA)** hosted on **Vercel** (`https://th3ee.in`), backed by **InsForge** (managed PostgreSQL 15.18, PostgREST-style database API, GoTrue-style Auth, and Deno Edge Functions), **Razorpay** for INR payments, and **Cloudflare R2** for media/product imagery.

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         CUSTOMER / ADMIN BROWSER                         │
│                    https://th3ee.in (React 18 + Vite)                    │
└───────────────┬───────────────────────────────┬──────────────────────────┘
                │                               │
                ▼                               ▼
┌───────────────────────────────┐   ┌──────────────────────────────────────┐
│       VERCEL EDGE / CDN       │   │        RAZORPAY CHECKOUT SDK         │
│  - Static SPA + Prerendered   │   │  - checkout.razorpay.com/v1/checkout │
│    SEO HTML pages             │   │  - UPI / Cards / NetBanking          │
│  - Security headers & CSP     │   └───────────────┬──────────────────────┘
│  - Vercel Analytics & Speed   │                   │
└───────────────────────────────┘                   │
                │                                   │
                ▼                                   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                 INSFORGE BACKEND (PERMANENTLY PAUSED)                    │
│              https://28fmr484.ap-southeast.insforge.app                  │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌──────────────────┐  │
│  │  PostgreSQL 15.18   │  │  InsForge Auth      │  │  Deno Edge Fns   │  │
│  │  - 13 schemas       │  │  - Email/Password   │  │  - razorpay-     │  │
│  │  - 82 tables        │  │  - OTP / Reset      │  │    checkout      │  │
│  │  - 70 functions     │  │  - OAuth (Google,   │  │  - r2-upload     │  │
│  │  - 36 triggers      │  │    GitHub, Facebook)│  │  - social-preview│  │
│  │  - 61 RLS policies  │  │                     │  │                  │  │
│  └─────────────────────┘  └─────────────────────┘  └────────┬─────────┘  │
└─────────────────────────────────────────────────────────────┼────────────┘
                                                              │
                                                              ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                         CLOUDFLARE R2 STORAGE                            │
│         https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev              │
│   Product photography, logos, avatars, custom-artwork uploads (S3 API)   │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Frontend Technology Stack

- **Framework:** React `18.3.1` with TypeScript `~5.6.3`
- **Build Tool:** Vite `^6.0.5` (`vite build && npx tsx scripts/prerender-seo.ts`)
- **Styling & UI:** Tailwind CSS `^3.4.16`, `lucide-react` `^1.61.0`, `motion` `^14.4.0`, `three` `^0.186.1`, `qrcode` `^1.5.4`
- **Backend SDK:** `@insforge/sdk` `^1.5.2`
- **Observability:** `@vercel/analytics` `^2.0.1`, `@vercel/speed-insights` `^2.0.0`

---

## 3. Repository Directory Structure

```text
th3ee-deploy/
├── functions/                     # InsForge Deno Edge Functions
│   ├── r2-upload/index.ts         # Authenticated/Admin S3 upload to Cloudflare R2
│   ├── razorpay-checkout/index.ts # Order creation, server-side pricing/coupons/delivery, Razorpay API & webhooks
│   └── social-preview/index.ts    # Dynamic OpenGraph HTML generator (legacy/optional)
├── migrations/                    # 30 incremental PostgreSQL migration files (20261019–20261129)
├── public/                        # Static assets + prerendered SEO HTML & sitemap.xml
├── scripts/                       # SEO prerenderer & verification scripts
├── src/
│   ├── App.tsx                    # Monolithic root router, state manager, storefront views & admin shell (7,924 lines)
│   ├── components/
│   │   ├── admin/                 # 6 admin managers (Orders, Custom Orders, Coupons, Loyalty, Size Charts, Analytics)
│   │   ├── auth/                  # CustomerAccountView, CustomerAuthModal, PasswordStrengthMeter
│   │   ├── bag/                   # BagView
│   │   ├── checkout/              # CheckoutView, PaymentConfirmationReceipt
│   │   ├── common/                # ErrorBoundary, NotFoundView, PassQRCodes, ShareProductModal
│   │   ├── coupons/               # CouponSelectorModal
│   │   ├── customise/             # CustomiseWizard, CustomOrderTrackingView, VariantQuantityMatrix, etc.
│   │   ├── delivery/              # DeliveryPartnerView
│   │   ├── loyalty/               # LoyaltyClubCard, TH3EEBoardingPass, VerifyPassView
│   │   ├── pages/                 # AboutView, CustomDtfView
│   │   ├── sizing/                # SizeFinderModal, HumanBodyIllustration
│   │   └── tracking/              # OrderTrackingView
│   ├── data/                      # Baseline fallback catalog (initialCatalog.ts, customiseCatalog.ts, defaultSizeCharts.ts)
│   ├── hooks/                     # useCartCoupons.ts
│   ├── lib/                       # insforge.ts, r2.ts, auth-validators.ts, errorHandler.ts, share.ts
│   ├── services/                  # 20 domain service modules wrapping InsForge DB/RPC/Auth/Functions
│   └── types/                     # analytics.ts, auth.ts, customise.ts, sizing.ts, store.ts
├── vercel.json                    # Security headers, CSP, www->apex redirect, SPA rewrite
└── vite.config.ts                 # Vite React config
```

---

## 4. Routing Architecture

Routing is implemented client-side inside `src/App.tsx` (`parseRouteFromLocation`, lines 625–724) using `window.location.pathname` + `history.pushState`, backed by `vercel.json` SPA rewrites (`/(.*) -> /index.html`) and prerendered static HTML entry points in `public/`.

### Customer-Facing Routes
| Path | View | Key Component(s) |
|---|---|---|
| `/` | Home / Hero & Featured Drops | `App.tsx` |
| `/shop`, `/shop/t-shirts`, `/shop/hoodies-sweats`, `/shop/baahubali` | Catalog & Filters | `App.tsx` |
| `/products/:slug` | Product Detail, Size Finder, Reviews, Share | `App.tsx`, `SizeFinderModal`, `ShareProductModal` |
| `/customise`, `/customize`, `/custom-dtf`, `/dtf` | Custom Apparel Request Wizard | `CustomiseWizard` |
| `/customise/track/:token`, `/customize/track/:token` | Live Custom Quote, Proofs & Payment | `CustomOrderTrackingView` |
| `/bag`, `/cart` | Shopping Bag & Coupon Selector | `BagView`, `CouponSelectorModal` |
| `/checkout` | Address, PIN Delivery Calc & Razorpay Checkout | `CheckoutView`, `PaymentConfirmationReceipt` |
| `/track`, `/track/:id`, `/order-tracking`, `/orders/:id/track` | Public Order Tracking | `OrderTrackingView` |
| `/account`, `/profile`, `/orders`, `/loyalty` | Customer Profile, Orders, Loyalty Stamps | `CustomerAccountView`, `LoyaltyClubCard` |
| `/verify-pass`, `/pass` | Loyalty Boarding Pass QR Verification | `VerifyPassView` |
| `/about` | Brand Story | `AboutView` |
| `/login`, `/register`, `/signup`, `/verify-email`, `/forgot-password`, `/reset-password` | Auth Flows | `CustomerAuthModal` / Auth Views |

### Internal / Staff Routes
| Path | View | Key Component(s) |
|---|---|---|
| `/atelier-admin`, `/owner`, `/admin`, `/secret-atelier` | Admin Command Center (13 tabs) | `App.tsx` + `src/components/admin/*` |
| `/delivery-partner`, `/delivery` | Delivery Partner Portal | `DeliveryPartnerView` |

---

## 5. Core Domain Flows

1. **Product Catalog & Fallback:** `productsService.getProducts()` queries `public.products` (`is_published = true`) via InsForge SDK and falls back to `INITIAL_MASTER_PRODUCTS` in `src/data/initialCatalog.ts` if the backend is unreachable. Cross-tab sync uses `BroadcastChannel` + `localStorage` (`catalogSync.ts`).
2. **Cart & Coupons:** Cart state is persisted in `localStorage` (`cart.service.ts`) with a guest token. Coupons are evaluated via PostgreSQL RPCs (`get_public_available_coupons`, `validate_coupon_for_cart`) through `useCartCoupons.ts` and `coupons.service.ts`.
3. **Checkout & Payments:** `CheckoutView.tsx` calls `razorpayService.createPaymentOrder()` -> InsForge Edge Function `razorpay-checkout` (`action: 'create-order'`). The edge function resolves PIN distance (India Post + Nominatim + OSRM), recalculates subtotal/shipping/coupons server-side, inserts into `orders` and `order_items`, and creates a Razorpay Order via `https://api.razorpay.com/v1/orders`. After Razorpay Checkout completes, `verify-payment` verifies HMAC-SHA256 and calls `confirm_order_payment` RPC.
4. **Authentication:**
   - **Customers:** Email/password, OTP/verification codes, password reset, and OAuth (Google, GitHub, Facebook) via `insforge.auth`, synced to `public.customers` via `ensure_customer` RPC.
   - **Admins:** Authenticated via `insforge.auth.signInWithPassword`, then verified against `public.admin_users` (`user_id`, `role = 'admin'`, `is_active = true`).
5. **Media & File Uploads:** `uploadService.uploadImage()` base64-encodes files and invokes the `r2-upload` edge function, which authenticates the user/admin and uploads directly to Cloudflare R2 via `@aws-sdk/client-s3`.
