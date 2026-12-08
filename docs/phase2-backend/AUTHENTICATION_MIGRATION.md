# TH3EE — Authentication Migration Plan & Script Report (Phase 2)

---

## 1. Existing Auth State (From Backup)

- **`auth.users`:** `17` users (`11` with password hashes, `6` OAuth-only, `16` email-verified).
- **`auth.user_providers`:** `7` OAuth provider linkages (`google`, `github`, `facebook`).
- **`public.customers`:** `16` rows (`14` linked via `auth_user_id`).
- **`public.admin_users`:** `1` active admin linked via `user_id -> auth.users(id)`.

---

## 2. Migration Strategy (`supabase/scripts/migrate_from_backup.py`)

1. **UUID Preservation:** `migrate_from_backup.py` generates `INSERT INTO auth.users (...) ON CONFLICT (id) DO NOTHING;` preserving the **exact `id` UUID** for every user so all `customers.auth_user_id`, `admin_users.user_id`, and `orders.customer_id` foreign keys remain 100% intact.
2. **Password Hashes:** Copies existing encrypted password hashes into `auth.users.encrypted_password` and sets `email_confirmed_at` for verified users.
3. **OAuth Reconfiguration (Manual Step in Supabase Dashboard):**
   - Enable Google, GitHub, and Facebook providers in **Supabase -> Authentication -> Providers**.
   - Update each provider's OAuth Authorized Redirect URI to `https://<project-ref>.supabase.co/auth/v1/callback`.
4. **Custom SMTP (Manual Step in Supabase Dashboard):**
   - Configure Custom SMTP (e.g., Resend / Brevo / Zoho) under **Supabase -> Project Settings -> Auth -> SMTP Settings** so signup verification and password reset emails deliver reliably.

---

## 3. Execution Status

- **Auth Migration SQL Generator:** **Ready** (`supabase/scripts/migrate_from_backup.py`).
- **Live Import & OAuth/SMTP Setup:** **Pending** Supabase project creation and provider/SMTP credentials.
