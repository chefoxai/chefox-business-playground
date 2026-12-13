#!/usr/bin/env bash
set -euo pipefail

# Restore a PostgreSQL custom-format backup into a throwaway database on the
# existing Chefox PostgreSQL container, then run the complete API migration
# and integration suite against that copy. Never connects to POSTGRES_DB.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP="${1:-}"
ENV_FILE="${CHEFOX_ENV_FILE:-$ROOT/.env}"
PG_CONTAINER="${PG_CONTAINER:-chefox-postgres}"
TEST_PORT="${TEST_API_BASE_PORT:-3101}"

if [[ -z "$BACKUP" || ! -f "$BACKUP" ]]; then
  echo "Usage: bash scripts/test-restored-backup.sh /path/to/chefox-db-backup.dump" >&2
  exit 2
fi
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: environment file is missing. Set CHEFOX_ENV_FILE or place .env in the repository root." >&2
  exit 1
fi
BACKUP="$(realpath "$BACKUP")"
ENV_FILE="$(realpath "$ENV_FILE")"
if ! docker inspect -f '{{.State.Running}}' "$PG_CONTAINER" 2>/dev/null | grep -qx true; then
  echo "ERROR: existing PostgreSQL container '$PG_CONTAINER' is not running; no containers were changed." >&2
  exit 1
fi
if ! [[ "$TEST_PORT" =~ ^[0-9]+$ ]] || (( TEST_PORT < 1024 || TEST_PORT > 65534 )); then
  echo "ERROR: TEST_API_BASE_PORT must be between 1024 and 65534." >&2
  exit 2
fi

DB_USER="$(docker exec "$PG_CONTAINER" printenv POSTGRES_USER)"
if [[ -z "$DB_USER" ]]; then
  echo "ERROR: Could not determine the PostgreSQL container user." >&2
  exit 1
fi
TEST_DB="chefox_backup_check_$(date +%s)_$$"
if (( ${#TEST_DB} > 63 )); then
  echo "ERROR: generated temporary database name is too long." >&2
  exit 1
fi

cleanup() {
  local status=$?
  if [[ -n "${TEST_DB:-}" ]]; then
    docker exec "$PG_CONTAINER" psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 \
      -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$TEST_DB' AND pid <> pg_backend_pid();" \
      >/dev/null 2>&1 || true
    docker exec "$PG_CONTAINER" dropdb -U "$DB_USER" --if-exists "$TEST_DB" >/dev/null 2>&1 || true
  fi
  if (( status == 0 )); then
    echo "Disposable backup restore and API migration tests passed. Temporary database removed."
  else
    echo "Backup rehearsal failed. The disposable database was scheduled for cleanup; the live database and n8n volume were not targeted." >&2
  fi
  exit "$status"
}
trap cleanup EXIT

echo "Validating PostgreSQL backup archive..."
docker exec -i "$PG_CONTAINER" pg_restore --list < "$BACKUP" >/dev/null

echo "Creating isolated disposable database: $TEST_DB"
docker exec "$PG_CONTAINER" createdb -U "$DB_USER" "$TEST_DB"

echo "Restoring backup into disposable database..."
docker exec -i "$PG_CONTAINER" pg_restore --no-owner --no-privileges --exit-on-error \
  -U "$DB_USER" --dbname "$TEST_DB" < "$BACKUP"

# The archived draft schema may contain a legacy plaintext-token table.
# This check reads only the table definition and row count, never token values.
LEGACY_COLUMN="$(docker exec "$PG_CONTAINER" psql -U "$DB_USER" -d "$TEST_DB" -At -v ON_ERROR_STOP=1 -c \
  "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='chefox' AND table_name='facebook_page_secrets' AND column_name='access_token');")"
if [[ "$LEGACY_COLUMN" == "t" ]]; then
  LEGACY_COUNT="$(docker exec "$PG_CONTAINER" psql -U "$DB_USER" -d "$TEST_DB" -At -v ON_ERROR_STOP=1 -c \
    "SELECT count(*) FROM chefox.facebook_page_secrets;")"
  if [[ "$LEGACY_COUNT" != "0" ]]; then
    echo "ERROR: disposable backup contains $LEGACY_COUNT legacy Page-token row(s)." >&2
    echo "No token values were read. Revoke affected Page tokens in Meta and review ADMIN-BOOTSTRAP.md before retrying." >&2
    exit 1
  fi
  echo "Empty legacy token table found in disposable copy; dropping only that temporary-copy table so migrations can be rehearsed."
  docker exec "$PG_CONTAINER" psql -U "$DB_USER" -d "$TEST_DB" -v ON_ERROR_STOP=1 \
    -c 'DROP TABLE chefox.facebook_page_secrets;'
fi

# Build a private connection string from .env without sourcing or printing it.
DATABASE_URL="$(python3 - "$ENV_FILE" "$DB_USER" "$TEST_DB" <<'PY'
import sys
from pathlib import Path
from urllib.parse import quote

values = {}
for raw in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines():
    line = raw.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    key, value = line.split("=", 1)
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
        value = value[1:-1]
    values[key.strip()] = value
password = values.get("POSTGRES_PASSWORD", "")
if not password:
    raise SystemExit("POSTGRES_PASSWORD is missing from .env")
print("postgresql://{}:{}@127.0.0.1:5432/{}".format(
    quote(sys.argv[2], safe=""), quote(password, safe=""), quote(sys.argv[3], safe="")
))
PY
)"

cd "$ROOT"
if ! (cd backend && node --input-type=module -e "await import('express'); await import('pg')") >/dev/null 2>&1; then
  echo "Installing the backend's locked production dependencies locally..."
  npm install --prefix backend --omit=dev --no-package-lock
fi

echo "Running all API migration, restart, auth, subscription and Messenger integration checks on the disposable copy..."
env \
  DATABASE_URL="$DATABASE_URL" \
  JWT_SECRET="chefox-disposable-backup-test-jwt-secret-32-chars" \
  PORT="$TEST_PORT" \
  TEST_API_BASE_PORT="$TEST_PORT" \
  COOKIE_SECURE=false \
  CORS_ORIGINS=http://localhost:8080 \
  N8N_TENANT_WEBHOOK_SECRET="chefox-disposable-backup-test-internal-secret" \
  N8N_TENANT_WEBHOOK_URL=http://127.0.0.1:9999/webhook/tenant-test \
  FACEBOOK_APP_ID=123456789 \
  FACEBOOK_REDIRECT_URI=https://api.example.test/api/public/facebook/callback \
  FACEBOOK_APP_SECRET=ci-test-meta-app-secret \
  FACEBOOK_VERIFY_TOKEN=ci-test-verify-token \
  RESEND_API_KEY=ci-only-resend-key \
  EMAIL_FROM="Chefox CI <no-reply@example.test>" \
  RESEND_API_BASE_URL=http://127.0.0.1:9998 \
  PAYMENT_BKASH_NUMBER=01700000000 \
  PAYMENT_NAGAD_NUMBER=01800000000 \
  node backend/scripts/test-migrations.mjs
