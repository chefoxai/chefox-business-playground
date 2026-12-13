#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/project/scripts" "$TMP/bin"
cp "$ROOT/scripts/preflight-local-stack.sh" "$TMP/project/scripts/"
chmod +x "$TMP/project/scripts/preflight-local-stack.sh"

cat > "$TMP/bin/docker" <<'DOCKER'
#!/usr/bin/env bash
set -euo pipefail
exit 0
DOCKER
chmod +x "$TMP/bin/docker"

write_env() {
  cat > "$TMP/project/.env" <<'ENV'
POSTGRES_PASSWORD=TEST_SECRET_POSTGRES_PASSWORD_123456789
N8N_ENCRYPTION_KEY=TEST_SECRET_N8N_ENCRYPTION_KEY_123456789
JWT_SECRET=TEST_SECRET_JWT_SECRET_123456789012345
N8N_TENANT_WEBHOOK_SECRET=TEST_SECRET_INTERNAL_WEBHOOK_123456789
COOKIE_SECURE=true
FRONTEND_URL=https://chefoxai.com
CORS_ORIGINS=https://chefoxai.com,https://www.chefoxai.com
FACEBOOK_TOKEN_ENCRYPTION_KEY=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
FACEBOOK_APP_ID=123456789
FACEBOOK_APP_SECRET=TEST_SECRET_META_APP_SECRET_123456789
FACEBOOK_VERIFY_TOKEN=TEST_SECRET_META_VERIFY_TOKEN_123456789
FACEBOOK_REDIRECT_URI=https://api.chefoxai.com/api/public/facebook/callback
RESEND_API_KEY=re_test_secret_resend_123456789
EMAIL_FROM="Chefox AI <no-reply@chefoxai.com>"
CLOUDFLARE_TUNNEL_TOKEN=TEST_SECRET_CLOUDFLARE_TUNNEL_TOKEN_123456789
PAYMENT_BKASH_NUMBER=01712345678
PAYMENT_BKASH_MODE=send_money
PAYMENT_NAGAD_NUMBER=01812345678
N8N_TENANT_WEBHOOK_URL=http://n8n:5678/webhook/chefox-tenant-messenger
ENV
  chmod 600 "$TMP/project/.env"
}

write_env
LOCAL_OUTPUT="$(cd "$TMP/project" && PATH="$TMP/bin:$PATH" bash scripts/preflight-local-stack.sh)"
if grep -q 'TEST_SECRET_' <<<"$LOCAL_OUTPUT"; then
  echo "Preflight leaked a secret value in local mode." >&2
  exit 1
fi

PRODUCTION_OUTPUT="$(cd "$TMP/project" && PATH="$TMP/bin:$PATH" bash scripts/preflight-local-stack.sh --production)"
if grep -q 'TEST_SECRET_' <<<"$PRODUCTION_OUTPUT"; then
  echo "Preflight leaked a secret value in production mode." >&2
  exit 1
fi
if ! grep -q "bKash Send Money mode is enabled" <<<"$PRODUCTION_OUTPUT"; then
  echo "Production preflight did not identify the configured Send Money mode." >&2
  exit 1
fi

# The production worktree can read the original private env file without copying secrets.
cp "$TMP/project/.env" "$TMP/external.env"
EXTERNAL_OUTPUT="$(cd "$TMP/project" && CHEFOX_ENV_FILE="$TMP/external.env" PATH="$TMP/bin:$PATH" bash scripts/preflight-local-stack.sh --production)"
if grep -q 'TEST_SECRET_' <<<"$EXTERNAL_OUTPUT"; then
  echo "Preflight leaked a secret from the external environment file." >&2
  exit 1
fi

# Reject unsupported transfer modes.
sed -i 's/^PAYMENT_BKASH_MODE=.*/PAYMENT_BKASH_MODE=unsupported/' "$TMP/project/.env"
if (cd "$TMP/project" && PATH="$TMP/bin:$PATH" bash scripts/preflight-local-stack.sh --production >/dev/null 2>&1); then
  echo "Production preflight accepted an unsupported bKash payment mode." >&2
  exit 1
fi
sed -i 's/^PAYMENT_BKASH_MODE=.*/PAYMENT_BKASH_MODE=send_money/' "$TMP/project/.env"

# Reject malformed bKash destination numbers.
sed -i 's/^PAYMENT_BKASH_NUMBER=.*/PAYMENT_BKASH_NUMBER=123/' "$TMP/project/.env"
if (cd "$TMP/project" && PATH="$TMP/bin:$PATH" bash scripts/preflight-local-stack.sh --production >/dev/null 2>&1); then
  echo "Production preflight accepted an invalid bKash destination number." >&2
  exit 1
fi
sed -i 's/^PAYMENT_BKASH_NUMBER=.*/PAYMENT_BKASH_NUMBER=01712345678/' "$TMP/project/.env"

sed -i '/^CLOUDFLARE_TUNNEL_TOKEN=/d' "$TMP/project/.env"
if (cd "$TMP/project" && PATH="$TMP/bin:$PATH" bash scripts/preflight-local-stack.sh --production >/dev/null 2>&1); then
  echo "Production preflight accepted a missing Cloudflare Tunnel token." >&2
  exit 1
fi

echo "Local and production preflight checks passed without exposing secret values."
