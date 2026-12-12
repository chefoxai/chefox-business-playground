# Secure GITOS Facebook Webhook Tunnel

This is an **additive Docker Compose overlay**. It does not change the existing n8n database, workflows, credentials, PostgreSQL service, API, or n8n volume.

## Security design

- Cloudflare Tunnel connects to an internal Nginx proxy.
- Nginx forwards only `GET` and `POST` requests for `/webhook/chefox-facebook-webhook` to the Compose service `n8n:5678`.
- Every other path returns HTTP 404. The n8n editor, REST API, health endpoints, and other webhook paths are not exposed through this hostname.
- The connector uses HTTP/2 over TCP rather than QUIC/UDP, which is useful on networks where UDP connectivity is unreliable.
- No host ports are published by either new service.

## Important preflight: preserve the restored SQLite instance

The restored GITOS instance uses the existing external Docker volume `n8n_data` and SQLite. Some repository Compose revisions configure n8n to use PostgreSQL and a different volume. **Do not replace the user's working Compose file with a repository copy, do not change n8n's DB_TYPE, and never run `docker compose down -v`.**

Before starting this overlay, inspect the active local Compose configuration and confirm:
1. It has a service named `n8n`.
2. That service mounts the original external volume `n8n_data` at `/home/node/.n8n`.
3. It does not set `DB_TYPE=postgresdb` or `DB_POSTGRESDB_*`.

If any check fails, stop and back up/repair the local Compose configuration before proceeding.

## Cloudflare setup

1. In Cloudflare Zero Trust, create a **Named Tunnel** for this machine and copy its connector token. Keep the token private.
2. Put the token in the local, git-ignored `.env` file as:
   `CLOUDFLARE_TUNNEL_TOKEN=... `
   Do not commit `.env`, paste the token into chat, or put it in frontend code.
3. In the tunnel's Public Hostnames configuration, add:
   - Hostname: `hooks.chefoxai.com`
   - Service type: HTTP
   - URL: `http://webhook-proxy:8080`
4. Save the hostname route. Cloudflare normally creates the corresponding tunnel DNS record. Do not delete or replace the apex/www GitHub Pages records or any mail records.

## Start (from repository root)

First validate the combined configuration without starting containers:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel config --quiet
```

Only after the SQLite preflight above and the Cloudflare token/hostname route are complete:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml up -d webhook-proxy
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel up -d gitos-webhook-tunnel
```

Inspect status and logs:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml ps
docker logs --tail=50 chefox-webhook-proxy
docker logs --tail=50 chefox-gitos-webhook-tunnel
```

Do not start the old Quick Tunnel service. Do not publish port 5678.

## Verify the route

After the Cloudflare connector reports a registered connection:
- `https://hooks.chefoxai.com/` should return 404.
- `https://hooks.chefoxai.com/healthz` should return 404.
- Only `/webhook/chefox-facebook-webhook` is forwarded to n8n.

Then confirm the existing n8n workflow is active/published and that its Webhook nodes use exactly `chefox-facebook-webhook` for both GET verification and POST events. Use the **Production URL**, not the Test URL, in Meta:
`https://hooks.chefoxai.com/webhook/chefox-facebook-webhook`

Keep the n8n editor at `http://localhost:5678`. Do not configure a public hostname for it.

## Rollback

Stop only the new connector/proxy services:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel stop gitos-webhook-tunnel webhook-proxy
```

This does not delete volumes or touch workflows/credentials.
