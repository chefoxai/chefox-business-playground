#!/usr/bin/env bash
set -euo pipefail
umask 077

BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"
BACKUP_DIR="$(cd "$BACKUP_DIR" && pwd)"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

echo "Backing up Chefox PostgreSQL database..."
docker compose exec -T postgres sh -lc 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUP_DIR/chefox-postgres-$STAMP.dump"

echo "Backing up the existing n8n SQLite volume (n8n_data)..."
# Stream the archive to the host shell instead of writing through a
# root-owned Docker bind mount. This keeps the backup owned by the WSL user
# and allows the restrictive host-side chmod below to work reliably.
docker run --rm \
  -v n8n_data:/source:ro \
  alpine:3.20 \
  tar -czf - -C /source . > "$BACKUP_DIR/chefox-n8n-data-$STAMP.tar.gz"

chmod 600 "$BACKUP_DIR/chefox-postgres-$STAMP.dump" "$BACKUP_DIR/chefox-n8n-data-$STAMP.tar.gz"
echo "Backup complete:"
echo "  $BACKUP_DIR/chefox-postgres-$STAMP.dump"
echo "  $BACKUP_DIR/chefox-n8n-data-$STAMP.tar.gz"
echo "Store these files and the Facebook token-encryption key in separate encrypted locations."
