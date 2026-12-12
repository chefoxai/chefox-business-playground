# Chefox API through the existing Cloudflare Tunnel

This is an additive ingress layer for the local Chefox API. It preserves the existing GITOS webhook hostname and does not publish PostgreSQL, the Docker daemon, or the n8n editor.

## Hostname routing

In the existing named Cloudflare Tunnel `chefox-production`, keep the current route unchanged:

- `hooks.chefoxai.com` → `http://webhook-proxy:8080`

Add one additional published application route on that same tunnel:

- `api.chefoxai.com` → `http://webhook-proxy:8080`

Both hostnames reach the same internal Nginx proxy. Nginx routes by the incoming Host header:

- `hooks.chefoxai.com`: only `GET` and `POST /webhook/chefox-facebook-webhook` reach n8n.
- `api.chefoxai.com`: only `GET /health` and `GET/POST/PATCH/OPTIONS /api/*` reach the API.
- All other hostnames and paths return 404.

Do not add a public hostname for `n8n`, `postgres`, port 5678, port 5432, or the Docker socket. The API's host port remains loopback-only.

## Apply the additive Compose overlay

Run from the repository root. This overlay expects the base Compose project to contain services named `api` and `n8n`; it does not edit the base Compose file or n8n volume/database configuration.

First validate without changing running containers:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel config --quiet
```

After confirming the existing local project and original n8n data volume are intact, apply only the proxy and named tunnel services:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml up -d webhook-proxy
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel up -d gitos-webhook-tunnel
```

The tunnel connector uses the existing `CLOUDFLARE_TUNNEL_TOKEN` from the git-ignored local `.env`. Never put that token in GitHub, frontend build variables, or chat.

## API browser authentication

The API issues a `Secure; HttpOnly; SameSite=Lax` session cookie. The frontend sends requests with `credentials: "include"`; it does not read or store the token in localStorage. The frontend and API are same-site subdomains (`chefoxai.com` and `api.chefoxai.com`), while CORS still requires the exact frontend origin.

Set the local API `.env` to the exact production frontend origins:

```env
CORS_ORIGINS=https://chefoxai.com,https://www.chefoxai.com
COOKIE_SECURE=true
```

Do not use `*`. The API trusts one reverse-proxy hop; Nginx forwards Cloudflare's visitor IP for per-IP signup/login throttles. Those counters are in-process and appropriate only for the current single API instance; move them to a shared store before running multiple API replicas.

## Point GitHub Pages at the API

In GitHub repository settings, open **Secrets and variables → Actions → Variables** and create/update:

- Name: `CHEFOX_API_URL`
- Value: `https://api.chefoxai.com`

This is a public API origin, not a secret. The existing Pages workflow injects it as `VITE_CHEFOX_API_URL`. Re-run the GitHub Pages deployment after setting the variable.

## Verify

After the Cloudflare route and connector are active:

```bash
curl -i https://api.chefoxai.com/health
curl -i https://api.chefoxai.com/api/plans
curl -i https://api.chefoxai.com/anything-else
curl -i https://hooks.chefoxai.com/
```

Expected: health and plans return 200, while the two unapproved paths return 404. Confirm the existing Facebook webhook still receives a test event. Then test signup/login from `https://chefoxai.com` in a browser; the API session cookie should be HttpOnly and Secure.

If the PC, WSL, Docker, API, or tunnel connector is stopped, the local API will be unavailable. This is a self-hosted development deployment, not yet a highly available production service.
