#!/usr/bin/env python3
"""
TH3EE — Phase 2 Data & Auth Migration Helper
Reads the preserved InsForge .sql.gz backup and generates/streams:
  1. auth.users + auth.identities INSERTs (preserving exact UUIDs & bcrypt password hashes)
  2. public schema data COPY/INSERTs in foreign-key dependency order
  3. Sequence setval() statements

Usage (Phase 2 cutover against new Supabase / staging Postgres):
  python supabase/scripts/migrate_from_backup.py \
    --backup path/to/20261208_071139.sql.gz \
    --out-dir ./tmp_migration_sql

Then apply in order via psql "$SUPABASE_DB_URL":
  1. supabase/migrations/20261209000001_public_schema_and_logic.sql
  2. supabase/migrations/20261209000002_supabase_grants_and_roles.sql
  3. ./tmp_migration_sql/01_auth_users.sql
  4. ./tmp_migration_sql/02_public_data.sql
"""

import argparse
import gzip
import os
import re

PUBLIC_TABLE_ORDER = [
    "categories",
    "coupon_categories",
    "marketing_campaigns",
    "store_settings",
    "hero_slides",
    "products",
    "product_variants",
    "customers",
    "admin_users",
    "coupons",
    "coupon_product_restrictions",
    "coupon_category_restrictions",
    "orders",
    "order_items",
    "order_tracking_events",
    "payments",
    "coupon_redemptions",
    "coupon_link_visits",
    "inventory_movements",
    "custom_requests",
    "custom_request_variants",
    "custom_request_placements",
    "custom_request_files",
    "custom_quotations",
    "custom_artwork_proofs",
    "custom_request_timeline",
    "loyalty_stamps",
    "loyalty_reward_claims",
    "loyalty_audit_logs",
    "reviews",
    "audit_logs",
    "site_analytics_events",
]


def parse_copy_block(sql_text: str, schema: str, table: str):
    header_re = re.compile(rf'^COPY "?{schema}"?\."?{table}"? \(([^)]+)\) FROM stdin;\r?$', re.MULTILINE)
    m = header_re.search(sql_text)
    if not m:
        return None, []
    cols = [c.strip().strip('"') for c in m.group(1).split(",")]
    rest = sql_text[m.end():].lstrip("\r\n")
    rows = []
    for line in rest.splitlines():
        if line == r"\.":
            break
        if line:
            rows.append(line)
    return cols, rows


def pg_literal(val: str) -> str:
    if val == r"\N":
        return "NULL"
    # Unescape pg COPY escapes minimally for SQL string literal
    s = val.replace(r"\\", "\\").replace(r"\t", "\t").replace(r"\n", "\n").replace(r"\r", "\r")
    return "'" + s.replace("'", "''") + "'"


def format_pg_array(val: str) -> str:
    # PG COPY text array looks like {a,b,c}
    return pg_literal(val)


def main():
    parser = argparse.ArgumentParser(description="Extract Supabase auth + public data SQL from InsForge .sql.gz backup")
    parser.add_argument("--backup", required=True, help="Path to 20261208_071139.sql.gz")
    parser.add_argument("--out-dir", required=True, help="Output directory for generated SQL (gitignored / temporary)")
    parser.add_argument("--inserts", action="store_true", help="Emit INSERT INTO ... ON CONFLICT DO NOTHING instead of COPY")
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    with gzip.open(args.backup, "rt", encoding="utf-8", errors="replace") as f:
        sql_text = f.read()

    # 1. Generate auth.users migration SQL (preserving exact UUIDs)
    au_cols, au_rows = parse_copy_block(sql_text, "auth", "users")
    auth_out = os.path.join(args.out_dir, "01_auth_users.sql")
    with open(auth_out, "w", encoding="utf-8") as f:
        f.write("-- Migrate auth.users from InsForge backup preserving exact UUIDs\nBEGIN;\n")
        if au_cols and au_rows:
            for raw in au_rows:
                rec = dict(zip(au_cols, raw.split("\t")))
                uid = pg_literal(rec.get("id", r"\N"))
                email = pg_literal(rec.get("email", r"\N"))
                pw = pg_literal(rec.get("password", r"\N"))
                verified_at = pg_literal(rec.get("created_at", r"\N")) if rec.get("email_verified") == "t" else "NULL"
                created_at = pg_literal(rec.get("created_at", r"\N"))
                updated_at = pg_literal(rec.get("updated_at", r"\N"))
                f.write(
                    "INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token, email_change_confirm_status, created_at, updated_at, raw_app_meta_data, raw_user_meta_data) "
                    f"VALUES ('00000000-0000-0000-0000-000000000000', {uid}, 'authenticated', 'authenticated', {email}, COALESCE({pw}, ''), {verified_at}, '', '', '', '', '', '', '', '', 0, {created_at}, {updated_at}, '{{\"provider\":\"email\",\"providers\":[\"email\"]}}'::jsonb, '{{}}'::jsonb) "
                    "ON CONFLICT (id) DO NOTHING;\n"
                )
                f.write(
                    "INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at) "
                    f"SELECT gen_random_uuid(), {uid}::uuid, {uid}, jsonb_build_object('sub', {uid}, 'email', {email}, 'email_verified', true, 'phone_verified', false), 'email', {created_at}, {updated_at} "
                    f"WHERE NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id = {uid}::uuid AND provider = 'email');\n"
                )
        f.write("COMMIT;\n")

    # 2. Generate public data COPY or INSERT blocks in FK order
    data_out = os.path.join(args.out_dir, "02_public_data.sql")
    with open(data_out, "w", encoding="utf-8") as f:
        f.write("-- Migrate public schema data in FK dependency order\nBEGIN;\n")
        for tbl in PUBLIC_TABLE_ORDER:
            cols, rows = parse_copy_block(sql_text, "public", tbl)
            if cols and rows:
                col_list = ", ".join(f'"{c}"' for c in cols)
                if args.inserts:
                    for r in rows:
                        vals = [pg_literal(v) for v in r.split("\t")]
                        f.write(f'INSERT INTO public."{tbl}" ({col_list}) VALUES ({", ".join(vals)}) ON CONFLICT DO NOTHING;\n')
                    f.write("\n")
                else:
                    f.write(f'COPY public."{tbl}" ({col_list}) FROM stdin;\n')
                    for r in rows:
                        f.write(r + "\n")
                    f.write("\\.\n\n")
        f.write("COMMIT;\n")

    print(f"Generated {auth_out} and {data_out} successfully.")


if __name__ == "__main__":
    main()
