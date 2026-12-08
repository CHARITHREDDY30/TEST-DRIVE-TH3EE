# TH3EE — InsForge to Supabase Migration Mapping (Phase 1 Audit)

This document maps every InsForge capability currently used by TH3EE to its target **Supabase + Cloudflare R2 + External Backup** equivalent.

---

## 1. Platform Component Mapping

| Layer | Current (InsForge) | Target (Supabase Hybrid) | Notes |
|---|---|---|---|
| **Database** | InsForge PostgreSQL 15.18 (`public` + platform schemas) | Supabase PostgreSQL 15+ (`public` schema only) | Import **only** `public` schema tables/functions/triggers/indexes/RLS + selected `auth.users` / `auth.identities`. Do **not** import `compute`, `deployments`, `functions`, `memory`, `monitoring`, `payments`, `realtime`, `schedules`, `system`. |
| **Client SDK** | `@insforge/sdk` (`src/lib/insforge.ts`) | `@supabase/supabase-js` (`src/lib/supabase.ts`) | Wrap behind a clean data/auth client so all 17+ services in `src/services/*` use standard Supabase `.from()`, `.rpc()`, `.auth`, `.functions.invoke()`. |
| **Authentication** | `insforge.auth` (Email/Pass, OTP, Reset, Google/GitHub/Facebook OAuth) | Supabase Auth (`supabase.auth`) + `auth.users` / `auth.identities` | Reconfigure Google/GitHub/Facebook OAuth redirect URIs in provider consoles to point to Supabase Auth callback URL. |
| **Admin Authorization** | `public.admin_users` checked via `auth.uid()` / `user_id` | Same `public.admin_users` + Supabase Auth `auth.uid()` | RLS helper `is_admin()` continues to work identically once `auth.uid()` matches migrated `auth.users.id`. |
| **Edge Functions** | InsForge Deno Functions (`razorpay-checkout`, `r2-upload`, `social-preview`) | Supabase Edge Functions (`supabase/functions/*`) | Replace `npm:@insforge/sdk` with `npm:@supabase/supabase-js@2`; replace `INSFORGE_BASE_URL` / `ANON_KEY` with `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`. |
| **Object Storage** | Cloudflare R2 (`r2-upload` edge fn) + unused `storage.buckets` | **Keep Cloudflare R2** (via Supabase Edge Function `r2-upload`) | Zero media migration needed; all product images remain on `pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev`. |
| **Transactional / Auth Email** | InsForge built-in email (`email.config` disabled) | Supabase Auth + Custom SMTP (e.g. Resend / Brevo) | Required for reliable signup verification and password reset emails. |
| **Payments** | Razorpay Live (`razorpay-checkout`) | Razorpay Live via Supabase Edge Function `razorpay-checkout` | Update Razorpay Dashboard webhook URL to the new Supabase Edge Function URL. |
| **Disaster Recovery** | Single vendor backup | Independent `pg_dump` + encrypted external backup (Phase 3) | Ensures TH3EE can restore to any PostgreSQL host if any cloud provider disappears. |

---

## 2. Database Object Migration Rules

1. **RLS & Role Compatibility:** Policies referencing `auth.uid()` work natively in Supabase PostgreSQL. Normalize any non-standard roles to `anon`, `authenticated`, `service_role`.
2. **Auth Trigger / Customer Sync:** Preserve `ensure_customer` RPC and `public.customers.auth_user_id -> auth.users(id)` linkage using the exact original `uuid`s from `auth.users` so all 4 orders and 16 customer records stay linked.
3. **Environment Variable Mapping (Vercel & Edge Functions):**
   - `VITE_INSFORGE_URL` -> `VITE_SUPABASE_URL`
   - `VITE_INSFORGE_ANON_KEY` -> `VITE_SUPABASE_ANON_KEY`
   - `VITE_R2_PUBLIC_BASE_URL` -> **Unchanged**
   - `RAZORPAY_LIVE_KEY_ID`, `RAZORPAY_LIVE_KEY_SECRET`, `RAZORPAY_LIVE_WEBHOOK_SECRET`, `RAZORPAY_MODE=live` -> Supabase Edge Function Secrets
   - `R2_ENDPOINT`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` -> Supabase Edge Function Secrets
