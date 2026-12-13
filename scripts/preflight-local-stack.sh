#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-local}"
if [[ "$MODE" != "local" && "$MODE" != "--production" ]]; then
  echo "Usage: bash scripts/preflight-local-stack.sh [--production]" >&2
  exit 2
fi
PRODUCTION=false
[[ "$MODE" == "--production" ]] && PRODUCTION=true

ENV_FILE="${CHEFOX_ENV_FILE:-$PWD/.env}"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: environment file is missing. Set CHEFOX_ENV_FILE or configure .env privately." >&2
  exit 1
fi

# Parse dotenv values without sourcing or executing the file.
python3 - "$PRODUCTION" "$ENV_FILE" <<'PY'
import re
import sys
from pathlib import Path

production = sys.argv[1] == "true"
env_file = Path(sys.argv[2])
values = {}
for raw in env_file.read_text(encoding="utf-8").splitlines():
    line = raw.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    key, value = line.split("=", 1)
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
        value = value[1:-1]
    values[key.strip()] = value

errors = []
warnings = []

def usable(key):
    value = values.get(key, "").strip()
    if not value:
        return False
    if re.search(r"(CHANGE_THIS|YOUR_|GENERATE_|re_your_|example\.invalid)", value, re.I):
        return False
    return True

for key, minimum in (
    ("POSTGRES_PASSWORD", 24),
    ("N8N_ENCRYPTION_KEY", 32),
    ("JWT_SECRET", 32),
    ("N8N_TENANT_WEBHOOK_SECRET", 32),
):
    if not usable(key) or len(values.get(key, "")) < minimum:
        errors.append(f"{key} must be configured with at least {minimum} characters.")

if values.get("COOKIE_SECURE", "").lower() != "true":
    errors.append("COOKIE_SECURE must be true for the public HTTPS website.")

if values.get("FRONTEND_URL", "").rstrip("/") != "https://chefoxai.com":
    warnings.append("FRONTEND_URL should be https://chefoxai.com for production email and OAuth redirects.")

if not re.fullmatch(r"[a-fA-F0-9]{64}", values.get("FACEBOOK_TOKEN_ENCRYPTION_KEY", "")):
    warnings.append("Facebook Page connection is not ready: FACEBOOK_TOKEN_ENCRYPTION_KEY must be 64 hex characters.")

if not values.get("CORS_ORIGINS") or not all(
    origin in values.get("CORS_ORIGINS", "").split(",")
    for origin in ("https://chefoxai.com", "https://www.chefoxai.com")
):
    warnings.append("CORS_ORIGINS should allow only the live frontend origins: chefoxai.com and www.chefoxai.com.")

if production:
    for key in ("FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET", "FACEBOOK_VERIFY_TOKEN", "RESEND_API_KEY", "EMAIL_FROM", "CLOUDFLARE_TUNNEL_TOKEN"):
        if not usable(key):
            errors.append(f"{key} is required for production launch.")
    if values.get("FACEBOOK_REDIRECT_URI") != "https://api.chefoxai.com/api/public/facebook/callback":
        errors.append("FACEBOOK_REDIRECT_URI must exactly match the Meta app's registered callback.")
    if not re.fullmatch(r"[a-fA-F0-9]{64}", values.get("FACEBOOK_TOKEN_ENCRYPTION_KEY", "")):
        errors.append("FACEBOOK_TOKEN_ENCRYPTION_KEY must be exactly 64 hexadecimal characters.")
    if values.get("FRONTEND_URL", "").rstrip("/") != "https://chefoxai.com":
        errors.append("FRONTEND_URL must be https://chefoxai.com.")
    if not values.get("N8N_TENANT_WEBHOOK_URL", "").startswith("http://n8n:5678/webhook/"):
        errors.append("N8N_TENANT_WEBHOOK_URL must target the private n8n service on the Docker network.")
    if not all(origin in values.get("CORS_ORIGINS", "").split(",") for origin in ("https://chefoxai.com", "https://www.chefoxai.com")):
        errors.append("CORS_ORIGINS must include the exact production frontend origins.")
    if not re.search(r"@chefoxai\.com[>\s]*$", values.get("EMAIL_FROM", "")):
        errors.append("EMAIL_FROM must use a verified @chefoxai.com sender.")
    if not values.get("RESEND_API_KEY", "").startswith("re_") or len(values.get("RESEND_API_KEY", "")) < 20:
        errors.append("RESEND_API_KEY must be a valid-looking private Resend key.")
    if not values.get("FACEBOOK_APP_ID", "").isdigit():
        errors.append("FACEBOOK_APP_ID must be the numeric ID of the Chefox Meta app.")
    if len(values.get("FACEBOOK_VERIFY_TOKEN", "")) < 24:
        errors.append("FACEBOOK_VERIFY_TOKEN must contain at least 24 characters.")
    if len(values.get("CLOUDFLARE_TUNNEL_TOKEN", "")) < 40:
        errors.append("CLOUDFLARE_TUNNEL_TOKEN does not look like a complete tunnel token.")
    if set(values.get("CORS_ORIGINS", "").split(",")) != {"https://chefoxai.com", "https://www.chefoxai.com"}:
        errors.append("CORS_ORIGINS must contain only the apex and www production frontend origins.")
    payment_values = {values.get("PAYMENT_BKASH_NUMBER", "").strip(), values.get("PAYMENT_NAGAD_NUMBER", "").strip()}
    if payment_values.intersection({"01700000000", "01800000000"}):
        errors.append("Replace the sample CI payment numbers with your real payment destinations.")
    bkash_mode = values.get("PAYMENT_BKASH_MODE", "merchant").strip().lower() or "merchant"
    if bkash_mode not in {"merchant", "send_money"}:
        errors.append("PAYMENT_BKASH_MODE must be either merchant or send_money.")
    bkash_number = values.get("PAYMENT_BKASH_NUMBER", "").strip()
    if bkash_number and not re.fullmatch(r"01[3-9][0-9]{8}", bkash_number):
        errors.append("PAYMENT_BKASH_NUMBER must be a valid Bangladesh mobile number.")
    if not (usable("PAYMENT_BKASH_NUMBER") or usable("PAYMENT_NAGAD_NUMBER")):
        errors.append("Configure at least one real bKash or Nagad payment destination before accepting subscriptions.")
    if bkash_mode == "send_money" and usable("PAYMENT_BKASH_NUMBER"):
        warnings.append("bKash Send Money mode is enabled. Confirm with bKash that this account type may be used for business collections; a Personal Retail Account is the official small-business option.")
else:
    for key in ("FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET", "RESEND_API_KEY", "CLOUDFLARE_TUNNEL_TOKEN"):
        if not usable(key):
            warnings.append(f"{key} is not configured yet; its production feature will remain unavailable.")

for warning in warnings:
    print("WARN: " + warning)
for error in errors:
    print("ERROR: " + error)
if errors:
    sys.exit(1)
print("Private .env checks passed; no secret values were displayed.")
PY
if [[ "$(stat -c '%a' "$ENV_FILE" 2>/dev/null || echo unknown)" != "600" ]]; then
  echo "WARN: consider running chmod 600 .env so local secrets are readable only by your WSL user."
fi

echo "Checking Docker daemon..."
docker info >/dev/null

echo "Checking the existing n8n_data volume..."
docker volume inspect n8n_data >/dev/null

echo "Validating base Docker Compose configuration..."
docker compose --env-file "$ENV_FILE" -f docker-compose.yml config --quiet

if grep -Eq '^CLOUDFLARE_TUNNEL_TOKEN=.{8,}$' "$ENV_FILE"; then
  echo "Validating Cloudflare Tunnel overlay..."
  docker compose --env-file "$ENV_FILE" -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel config --quiet
elif [[ "$PRODUCTION" == true ]]; then
  echo "ERROR: Cloudflare Tunnel token is required for production." >&2
  exit 1
else
  echo "WARN: Cloudflare Tunnel overlay not checked because no tunnel token is configured."
fi

echo "Preflight completed. No containers, volumes, migrations, or credentials were changed."
