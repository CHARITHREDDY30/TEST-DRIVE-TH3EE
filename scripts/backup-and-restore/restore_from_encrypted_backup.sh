#!/usr/bin/env bash
# =============================================================================
# TH3EE — Independent Disaster Recovery Restore Script
# Decrypts an AES-256-CBC (.sql.gz.enc) backup from Cloudflare R2 and restores
# it into ANY PostgreSQL 15/17 target (Supabase, Neon, RDS, or local Postgres).
#
# Usage:
#   export BACKUP_ENCRYPTION_KEY="your-passphrase"
#   export TARGET_DB_URL="postgresql://postgres:PASS@HOST:5432/postgres"
#   ./scripts/backup-and-restore/restore_from_encrypted_backup.sh th3ee_20261209_023000.sql.gz.enc
# =============================================================================

set -euo pipefail

ENC_FILE="${1:-}"
if [ -z "$ENC_FILE" ] || [ ! -f "$ENC_FILE" ]; then
  echo "Usage: $0 <path-to-th3ee_YYYYMMDD_HHMMSS.sql.gz.enc>"
  exit 1
fi

if [ -z "${BACKUP_ENCRYPTION_KEY:-}" ] || [ -z "${TARGET_DB_URL:-}" ]; then
  echo "ERROR: Set BACKUP_ENCRYPTION_KEY and TARGET_DB_URL environment variables."
  exit 1
fi

TMP_GZ="${ENC_FILE%.enc}"
TMP_SQL="${TMP_GZ%.gz}"

echo "1. Decrypting $ENC_FILE..."
openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 \
  -in "$ENC_FILE" \
  -out "$TMP_GZ" \
  -pass env:BACKUP_ENCRYPTION_KEY

echo "2. Verifying gzip integrity..."
gzip -t "$TMP_GZ"
gzip -dc "$TMP_GZ" > "$TMP_SQL"

echo "3. Restoring into target PostgreSQL..."
psql "$TARGET_DB_URL" -v ON_ERROR_STOP=1 -f "$TMP_SQL"

echo "4. Cleaning up temporary plaintext files..."
rm -f "$TMP_GZ" "$TMP_SQL"

echo "Restore completed successfully."
