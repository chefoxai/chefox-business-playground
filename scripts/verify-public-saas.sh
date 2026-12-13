#!/usr/bin/env bash
set -Eeuo pipefail

FRONTEND_URL="${FRONTEND_URL:-https://chefoxai.com}"
API_URL="${API_URL:-https://api.chefoxai.com}"
FRONTEND_URL="${FRONTEND_URL%/}"
API_URL="${API_URL%/}"

command -v curl >/dev/null || { echo "ERROR: curl is required." >&2; exit 1; }
command -v node >/dev/null || { echo "ERROR: Node.js is required." >&2; exit 1; }

echo "Checking public Chefox frontend: $FRONTEND_URL"
FRONTEND_HTML="$(curl --fail --silent --show-error --location --max-time 20 "$FRONTEND_URL/")"
if ! grep -qi "Chefox" <<<"$FRONTEND_HTML"; then
  echo "ERROR: frontend responded, but the expected Chefox content was not found." >&2
  exit 1
fi

# The www hostname is configured as an alias and must also serve the HTTPS site.
echo "Checking public www frontend: https://www.chefoxai.com"
WWW_HTML="$(curl --fail --silent --show-error --location --max-time 20 https://www.chefoxai.com/)"
if ! grep -qi "Chefox" <<<"$WWW_HTML"; then
  echo "ERROR: www frontend did not serve the expected Chefox content over HTTPS." >&2
  exit 1
fi

echo "Checking public API health: $API_URL/health"
HEALTH_JSON="$(curl --fail --silent --show-error --location --max-time 15 "$API_URL/health")"
node --input-type=module -e '
  const value = JSON.parse(process.argv[1]);
  if (value.status !== "ok" || value.database !== "connected") {
    throw new Error("API health response is not healthy");
  }
  process.stdout.write("API health and PostgreSQL connection are OK.\\n");
' "$HEALTH_JSON"

echo "Checking the live subscription catalog"
PLANS_JSON="$(curl --fail --silent --show-error --location --max-time 15 "$API_URL/api/plans")"
node --input-type=module -e '
  const value = JSON.parse(process.argv[1]);
  const plans = Array.isArray(value.plans) ? value.plans : [];
  const required = [
    { slug: "starter", name: "Starter" },
    { slug: "growth", name: "Business" },
    { slug: "scale", name: "Premium" },
  ];
  for (const expected of required) {
    const plan = plans.find((item) => item.slug === expected.slug);
    if (!plan || plan.name !== expected.name || Number(plan.monthly_price_bdt) <= 0 || !Array.isArray(plan.features)) {
      throw new Error("Missing or invalid public plan: " + expected.name + " (" + expected.slug + ")");
    }
  }
  process.stdout.write("Starter, Business and Premium plans are available.\\n");
' "$PLANS_JSON"

for origin in "https://chefoxai.com" "https://www.chefoxai.com"; do
  echo "Checking credentialed CORS for $origin"
  HEADERS="$(curl --fail --silent --show-error --location --max-time 15 -D - -o /dev/null -H "Origin: $origin" "$API_URL/api/plans")"
  if ! grep -Eiq "^access-control-allow-origin:[[:space:]]*$origin[[:space:]]*$" <<<"$HEADERS"; then
    echo "ERROR: API did not allow the exact frontend origin $origin." >&2
    exit 1
  fi
  if ! grep -Eiq "^access-control-allow-credentials:[[:space:]]*true[[:space:]]*$" <<<"$HEADERS"; then
    echo "ERROR: credentialed CORS is not enabled for $origin." >&2
    exit 1
  fi
done

echo
echo "SUCCESS: apex and www frontends, API HTTPS/health, PostgreSQL health, plan catalog and both frontend CORS origins passed."
