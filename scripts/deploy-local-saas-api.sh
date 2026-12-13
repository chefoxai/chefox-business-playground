#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "ERROR: run this script from inside the Chefox Git repository." >&2
  exit 2
}
ENV_FILE="${CHEFOX_ENV_FILE:-$ROOT/.env}"
REMOTE_BRANCH="${CHEFOX_RELEASE_BRANCH:-feat/chefox-saas-consolidated}"
PG_CONTAINER="${PG_CONTAINER:-chefox-postgres}"
API_CONTAINER="${API_CONTAINER:-chefox-api}"
N8N_CONTAINER="${N8N_CONTAINER:-chefox-n8n}"
BACKUP_DIR=""
WORKTREE_BASE=""
WORKTREE=""
PROJECT_NAME=""

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: private .env not found. Set CHEFOX_ENV_FILE to its existing path; this script never creates or overwrites it." >&2
  exit 1
fi
ENV_FILE="$(realpath "$ENV_FILE")"

require_running_container() {
  local name="$1"
  if ! docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null | grep -qx true; then
    echo "ERROR: required data-service container '$name' is not running. No containers or volumes were changed." >&2
    exit 1
  fi
}

require_existing_container() {
  local name="$1"
  if ! docker inspect "$name" >/dev/null 2>&1; then
    echo "ERROR: expected API container '$name' does not exist. Refusing to create an unverified stack." >&2
    exit 1
  fi
}

cleanup() {
  local status=$?
  if [[ -n "$WORKTREE" && -d "$WORKTREE" ]]; then
    git -C "$ROOT" worktree remove --force "$WORKTREE" >/dev/null 2>&1 || true
    git -C "$ROOT" worktree prune >/dev/null 2>&1 || true
  fi
  if [[ -n "$WORKTREE_BASE" && -d "$WORKTREE_BASE" ]]; then
    rm -rf "$WORKTREE_BASE"
  fi
  if (( status != 0 )); then
    echo "SaaS API rollout stopped. Existing PostgreSQL and n8n containers/volumes were not intentionally removed." >&2
    if [[ -n "$BACKUP_DIR" ]]; then
      echo "Any completed backup files remain at: $BACKUP_DIR" >&2
    fi
  fi
  exit "$status"
}
trap cleanup EXIT

echo "== 1/8: Verify the existing local stack =="
require_running_container "$PG_CONTAINER"
# The API may be unhealthy after a failed release. It must exist in the same
# Compose project, but its health is deliberately not a prerequisite for repair.
require_existing_container "$API_CONTAINER"
require_running_container "$N8N_CONTAINER"
docker volume inspect n8n_data >/dev/null
PROJECT_NAME="$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' "$PG_CONTAINER")"
API_PROJECT="$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' "$API_CONTAINER")"
N8N_PROJECT="$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' "$N8N_CONTAINER")"
if [[ -z "$PROJECT_NAME" || "$PROJECT_NAME" == "<no value>" || "$API_PROJECT" != "$PROJECT_NAME" || "$N8N_PROJECT" != "$PROJECT_NAME" ]]; then
  echo "ERROR: API, PostgreSQL and n8n are not in the same Compose project. Refusing to guess network/volume ownership." >&2
  exit 1
fi
POSTGRES_ID="$(docker inspect -f '{{.Id}}' "$PG_CONTAINER")"
N8N_ID="$(docker inspect -f '{{.Id}}' "$N8N_CONTAINER")"
PROXY_ID="$(docker inspect -f '{{.Id}}' chefox-webhook-proxy 2>/dev/null || true)"
TUNNEL_ID="$(docker inspect -f '{{.Id}}' chefox-gitos-webhook-tunnel 2>/dev/null || true)"
docker exec "$PG_CONTAINER" pg_isready >/dev/null
echo "Existing API container, healthy PostgreSQL, n8n and external n8n_data volume are present."

echo "== 2/8: Fetch the validated SaaS release without touching your working tree =="
git -C "$ROOT" fetch --quiet origin "+refs/heads/$REMOTE_BRANCH:refs/remotes/origin/$REMOTE_BRANCH"
REMOTE_REF="refs/remotes/origin/$REMOTE_BRANCH"
git -C "$ROOT" rev-parse --verify "$REMOTE_REF^{commit}" >/dev/null
WORKTREE_BASE="$(mktemp -d "${TMPDIR:-/tmp}/chefox-saas-rollout.XXXXXX")"
WORKTREE="$WORKTREE_BASE/release"
git -C "$ROOT" worktree add --quiet --detach "$WORKTREE" "$REMOTE_REF"
ln -s "$ENV_FILE" "$WORKTREE/.env"
echo "Release commit: $(git -C "$WORKTREE" rev-parse --short HEAD)"

echo "== 3/8: Run non-destructive configuration preflight =="
(
  cd "$WORKTREE"
  CHEFOX_ENV_FILE="$ENV_FILE" bash scripts/preflight-local-stack.sh
  docker compose --project-name "$PROJECT_NAME" --env-file "$ENV_FILE" \
    -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel config --quiet
)

echo "== 4/8: Back up PostgreSQL and the existing n8n SQLite volume =="
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="$ROOT/backups/saas-rollout-$STAMP"
mkdir -p "$BACKUP_DIR"
(
  cd "$WORKTREE"
  COMPOSE_PROJECT_NAME="$PROJECT_NAME" bash scripts/backup-local-stack.sh "$BACKUP_DIR"
)
DB_BACKUP="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'chefox-postgres-*.dump' -print -quit)"
N8N_BACKUP="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'chefox-n8n-data-*.tar.gz' -print -quit)"
[[ -n "$DB_BACKUP" && -s "$DB_BACKUP" && -n "$N8N_BACKUP" && -s "$N8N_BACKUP" ]]
docker exec -i "$PG_CONTAINER" pg_restore --list < "$DB_BACKUP" >/dev/null
gzip -t "$N8N_BACKUP"
if ! tar -tzf "$N8N_BACKUP" | grep -Fx './database.sqlite' >/dev/null; then
  echo "ERROR: n8n backup does not contain database.sqlite; refusing to deploy." >&2
  exit 1
fi
chmod 600 "$DB_BACKUP" "$N8N_BACKUP"
echo "Both backup archives passed integrity checks."

echo "== 5/8: Rehearse all migrations and API integration tests on a disposable database =="
(
  cd "$WORKTREE"
  CHEFOX_ENV_FILE="$ENV_FILE" PG_CONTAINER="$PG_CONTAINER" \
    bash scripts/test-restored-backup.sh "$DB_BACKUP"
)

echo "== 6/8: Rebuild and replace only the API container =="
docker compose --project-name "$PROJECT_NAME" --env-file "$ENV_FILE" \
  -f "$WORKTREE/docker-compose.yml" -f "$WORKTREE/docker-compose.webhook.yml" \
  --profile webhook-tunnel up -d --build --no-deps api

echo "== 7/8: Verify API health and plan catalog =="
healthy=false
for _ in $(seq 1 45); do
  if curl -fsS http://127.0.0.1:3001/health | grep -q '"database":"connected"'; then
    healthy=true
    break
  fi
  sleep 2
done
if [[ "$healthy" != true ]]; then
  echo "ERROR: updated API did not become healthy. Inspect 'docker logs chefox-api'; backups are preserved." >&2
  exit 1
fi
PLANS_JSON="$(curl -fsS http://127.0.0.1:3001/api/plans)"
node --input-type=module -e 'const x=JSON.parse(process.argv[1]); if (!Array.isArray(x.plans) || x.plans.length < 1) process.exit(1); console.log("Available plans:", x.plans.length)' "$PLANS_JSON"

echo "== 8/8: Confirm data services were not recreated =="
[[ "$(docker inspect -f '{{.Id}}' "$PG_CONTAINER")" == "$POSTGRES_ID" ]]
[[ "$(docker inspect -f '{{.Id}}' "$N8N_CONTAINER")" == "$N8N_ID" ]]
if [[ -n "$PROXY_ID" ]]; then
  [[ "$(docker inspect -f '{{.Id}}' chefox-webhook-proxy)" == "$PROXY_ID" ]]
fi
if [[ -n "$TUNNEL_ID" ]]; then
  [[ "$(docker inspect -f '{{.Id}}' chefox-gitos-webhook-tunnel)" == "$TUNNEL_ID" ]]
fi

echo
echo "SUCCESS: Chefox SaaS API deployed from $REMOTE_BRANCH."
echo "PostgreSQL container, n8n container, n8n_data volume and existing webhook ingress were preserved."
echo "Verified backups: $DB_BACKUP and $N8N_BACKUP"
echo "The current Git branch and its uncommitted files were not switched, reset, stashed or overwritten."
