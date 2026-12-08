# TH3EE — External Services Audit (Phase 1 Audit)

This document inventories every external service connected to TH3EE, where it is configured, what depends on it, and what must change vs remain unchanged during migration.

---

## 1. Vercel (Frontend Hosting & Edge Routing)

- **Purpose:** Hosts the Vite-built React SPA, prerendered SEO pages, `sitemap.xml`, security headers, and `www.th3ee.in -> https://th3ee.in` redirect.
- **Configuration:** `vercel.json`, `package.json` (`npm run build`), and Vercel Dashboard Project Environment Variables (`VITE_*`).
- **Dependents:** All storefront & admin routes.
- **Migration Action:**
  - **Change:** Update `vercel.json` CSP `connect-src` / `img-src` to allow the new Supabase project URL (`https://*.supabase.co`, `wss://*.supabase.co`) and replace Vercel env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` replacing `VITE_INSFORGE_*`).
  - **Keep Unchanged:** Domain routing (`th3ee.in`), R2 & Razorpay CSP directives, caching rules, SPA rewrites.

## 2. GitHub Repository (`CHARITHREDDY30/TEST-DRIVE-TH3EE`)

- **Purpose:** Source of truth for frontend, edge functions, and SQL migrations; triggers Vercel auto-deployments on push to `main`.
- **Migration Action:**
  - **Change:** Commit Phase 2+ Supabase migration code & updated edge functions.
  - **Keep Unchanged:** Never commit `.env*` or production secrets.

## 3. InsForge (Paused Backend — Being Wound Down)

- **Purpose:** Previously provided PostgreSQL 15.18, Auth, PostgREST database API, and Deno Edge Functions (`https://28fmr484.ap-southeast.insforge.app`).
- **Status:** Project `"TH3EE"` is permanently paused; restores are closed; SQL backup `20261208_071139.sql.gz` downloaded.
- **Migration Action:** Replace completely with **Supabase** (PostgreSQL + Auth + Edge Functions) + independent PostgreSQL recovery backup strategy.

## 4. Razorpay (Payment Gateway)

- **Purpose:** Live INR payment processing (`UPI`, `Cards`, `NetBanking`) using Live Key ID `rzp_live_Txsxpo4w72BXt7`.
- **Configuration:**
  - Frontend: `https://checkout.razorpay.com/v1/checkout.js` (`razorpay.service.ts`, `CustomOrderTrackingView.tsx`).
  - Backend: `functions/razorpay-checkout/index.ts` calling `https://api.razorpay.com/v1/orders` with `RAZORPAY_LIVE_KEY_ID` & `RAZORPAY_LIVE_KEY_SECRET`, plus HMAC-SHA256 verification and webhook verification (`RAZORPAY_LIVE_WEBHOOK_SECRET`).
- **Migration Action:**
  - **Change:** Move `RAZORPAY_LIVE_KEY_ID`, `RAZORPAY_LIVE_KEY_SECRET`, `RAZORPAY_LIVE_WEBHOOK_SECRET`, and `RAZORPAY_MODE=live` into **Supabase Edge Function Secrets**; update Razorpay Dashboard Webhook URL to the new **Supabase Edge Function URL**.
  - **Keep Unchanged:** Razorpay merchant account, live keys, order/signature verification logic.

## 5. Cloudflare R2 (Object Storage & CDN)

- **Purpose:** Stores all product images, brand assets, avatars, and custom artwork uploads.
- **Configuration:**
  - Public CDN URL: `https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev` (`src/lib/r2.ts`, `VITE_R2_PUBLIC_BASE_URL`).
  - Uploader: `functions/r2-upload/index.ts` using `@aws-sdk/client-s3` with `R2_ENDPOINT`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
- **Migration Action:**
  - **Change:** Copy the 4 `R2_*` secrets into **Supabase Edge Function Secrets** when deploying `r2-upload` to Supabase.
  - **Keep Unchanged:** R2 bucket, existing objects, and public CDN URLs (`r2.dev`) — all 12 products already point to R2 and remain 100% accessible independently of InsForge.

## 6. Email Delivery Service (Auth & Transactional)

- **Current State:** `email.config` in the InsForge backup shows `enabled = false` and `has_host = false`. InsForge was using its own built-in email relay for signup verification OTPs and password resets.
- **Migration Action:**
  - **Change:** Configure **Custom SMTP** in Supabase Auth (e.g., Resend, Brevo, or Zoho/Gmail SMTP for `support@th3ee.in`) so signup verification and password reset emails deliver reliably in production.

## 7. Shipping & Geolocation APIs

- **India Post Pincode API:** `https://api.postalpincode.in/pincode/{pin}`
- **OpenStreetMap Nominatim:** `https://nominatim.openstreetmap.org/search`
- **OSRM Routing:** `https://router.project-osrm.org/route/v1/driving/...`
- **Migration Action:** **Keep Unchanged** (public endpoints already allowed in `vercel.json` CSP).

## 8. Social & WhatsApp Deep Links

- WhatsApp Business link (`wa.me/919121798653`), Instagram (`@th3ee.verse`), Telegram/X/Facebook share links (`src/lib/share.ts`).
- **Migration Action:** **Keep Unchanged**.
