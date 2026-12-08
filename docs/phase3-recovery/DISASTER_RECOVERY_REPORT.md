# TH3EE — Phase 3: Independent Recovery & Encrypted External Backups

**Status:** Automated Backup Workflow & Recovery Runbook Implemented (GitHub Actions Secrets Required to Activate Schedule)

---

## 1. Disaster Recovery Architecture (Provider-Independent)

To ensure TH3EE can never be locked out by a single backend vendor:

1. **Automated Daily Encrypted Dumps:** [supabase-backup.yml](file:///c:/Users/Charith/OneDrive/Desktop/1%20DEPLOY/th3ee-deploy/.github/workflows/supabase-backup.yml) runs daily at `21:00 UTC` (`02:30 IST`) and on manual `workflow_dispatch`.
2. **Scope:** Dumps both `public` (all 32 tables, 40 functions, triggers, RLS, indexes, data) and `auth` (users, identities) using `pg_dump --clean --if-exists --no-owner --no-privileges`.
3. **Client-Side Encryption Before Upload:** Compressed with `gzip -9` and encrypted with `OpenSSL AES-256-CBC (PBKDF2, 100,000 iterations)` using `BACKUP_ENCRYPTION_KEY` before leaving the runner.
4. **External Off-Site Storage:** Stored in Cloudflare R2 (`s3://th3ee-product-images/backups/daily/`), completely separate from Supabase.
5. **Restore Anywhere:** [restore_from_encrypted_backup.sh](file:///c:/Users/Charith/OneDrive/Desktop/1%20DEPLOY/th3ee-deploy/scripts/backup-and-restore/restore_from_encrypted_backup.sh) decrypts, verifies gzip CRC, and restores into any PostgreSQL 15/17 instance (new Supabase project, Neon, AWS RDS, or self-hosted Postgres).

---

## 2. GitHub Repository Secrets Required to Activate Workflow

Add these **6 Secrets** in **GitHub → Repository → Settings → Secrets and variables → Actions**:

| Secret Name | Value |
|---|---|
| `SUPABASE_DB_URL` | Direct/Session Pooler PostgreSQL URI for `hrypzwhseostkwgvsrrv` |
| `BACKUP_ENCRYPTION_KEY` | Strong passphrase stored safely offline (e.g. password manager) |
| `R2_ENDPOINT` | `https://bf8401498a6b5e553fb5c48ea9e17cf5.r2.cloudflarestorage.com` |
| `R2_BUCKET_NAME` | `th3ee-product-images` |
| `R2_ACCESS_KEY_ID` | Your R2 Access Key ID |
| `R2_SECRET_ACCESS_KEY` | Your R2 Secret Access Key |

---

## 3. Next Phase

Once you add those GitHub Actions secrets and trigger a test run of `TH3EE Daily Encrypted Database Backup`, we are ready for **Phase 4: Frontend Cutover** (refactoring `src/` from `@insforge/sdk` to `@supabase/supabase-js`, updating `vercel.json` CSP, and switching Vercel env vars to `hrypzwhseostkwgvsrrv`).
