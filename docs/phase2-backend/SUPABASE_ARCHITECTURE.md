# TH3EE — Supabase Backend Architecture (Phase 2)

**Status:** Architecture, SQL Migrations, Edge Functions & Migration Scripts Prepared (Live Supabase Project Provisioning Pending Credentials)

---

## 1. Target Hybrid Architecture

TH3EE's Phase 2 backend replaces InsForge with **Supabase** (`PostgreSQL 15+`, `GoTrue Auth`, `PostgREST`, `Deno Edge Functions`) while keeping **Cloudflare R2** for object storage and **Razorpay Live** for INR payments:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                     VERCEL FRONTEND (Phase 4 Cutover)                    │
│                 https://th3ee.in (@supabase/supabase-js)                 │
└───────────────┬───────────────────────────────────┬──────────────────────┘
                │                                   │
                ▼                                   ▼
┌───────────────────────────────────────┐   ┌──────────────────────────────┐
│           SUPABASE BACKEND            │   │    RAZORPAY LIVE CHECKOUT    │
│  ┌─────────────────────────────────┐  │   │  rzp_live_Txsxpo4w72BXt7     │
│  │ PostgreSQL 15+ (`public`)       │  │   └──────────────┬───────────────┘
│  │ - 32 tables, 70 fns, 36 trigs   │  │                  │
│  │ - 61 RLS policies, 157 indexes  │  │                  │
│  └─────────────────────────────────┘  │                  │
│  ┌─────────────────────────────────┐  │                  │
│  │ Supabase Auth + Custom SMTP     │  │                  │
│  │ - 17 preserved user UUIDs       │  │                  │
│  │ - Google / GitHub / Facebook    │  │                  │
│  └─────────────────────────────────┘  │                  │
│  ┌─────────────────────────────────┐  │                  │
│  │ Supabase Edge Functions (Deno)  │◄─┼──────────────────┘
│  │ - razorpay-checkout             │  │
│  │ - r2-upload                     │  │
│  │ - social-preview                │  │
│  └────────────────┬────────────────┘  │
└───────────────────┼───────────────────┘
                    │
                    ▼
┌───────────────────────────────────────┐
│         CLOUDFLARE R2 STORAGE         │
│  pub-7f200224eefe4b0b9b167a01c3d7dabe │
└───────────────────────────────────────┘
```

---

## 2. Prepared Repository Artifacts

- `supabase/config.toml` — Supabase project & Edge Function configuration (`verify_jwt = false` for public/webhook-capable functions, Auth redirect URLs for `th3ee.in`).
- `supabase/migrations/20261209000001_public_schema_and_logic.sql` — Sanitized `public` schema DDL (`161 KB`, `315` blocks).
- `supabase/migrations/20261209000002_supabase_grants_and_roles.sql` — Standard `anon`, `authenticated`, `service_role` schema/table/sequence grants.
- `supabase/scripts/migrate_from_backup.py` — Deterministic generator for `auth.users` + `public` `COPY` data import from `20261208_071139.sql.gz`.
- `supabase/functions/razorpay-checkout/index.ts` — Ported to `npm:@supabase/supabase-js@2`.
- `supabase/functions/r2-upload/index.ts` — Ported to `npm:@supabase/supabase-js@2`.
- `supabase/functions/social-preview/index.ts` — Ported to `npm:@supabase/supabase-js@2`.
- `supabase/.env.example` — Secret template for Razorpay Live & Cloudflare R2.
