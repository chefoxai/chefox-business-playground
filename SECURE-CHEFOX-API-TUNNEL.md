# Chefox API through the existing Cloudflare Tunnel

This is an additive ingress layer for the local Chefox API. It preserves the existing GITOS webhook hostname and does not publish PostgreSQL, the Docker daemon, or the n8n editor.

## Hostname routing

In the existing named Cloudflare Tunnel `chefox-production`, keep the current route unchanged:

- `hooks.chefoxai.com` → `http://webhook-proxy:8080`

Add one additional published application route on that same tunnel:

- `api.chefoxai.com` → `http://webhook-proxy:8080`

Both hostnames reach the same internal Nginx proxy. Nginx routes by the incoming Host header:

- `hooks.chefoxai.com`: only `GET` and `POST /webhook/chefox-facebook-webhook` reach the existing GITOS n8n webhook.
- `api.chefoxai.com`: `GET /health` and `GET/POST/PATCH/DELETE/OPTIONS /api/*` reach the API.
- Private `/internal/*` endpoints and all other paths/hostnames return 404.

Do not add a public hostname for `n8n`, `postgres`, port 5678, port 5432, or the Docker socket. The API's host port remains loopback-only.

## Apply the additive Compose overlay

Run from the repository root. The base Compose file uses the existing external SQLite volume `n8n_data`; it does not replace or migrate n8n's database.

First validate without changing running containers:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel config --quiet
```

After confirming the existing local project and original n8n data volume are intact, apply only the proxy and named tunnel services:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml up -d webhook-proxy
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel up -d gitos-webhook-tunnel
```

The tunnel connector uses the existing `CLOUDFLARE_TUNNEL_TOKEN` from the git-ignored local `.env`. Never put that token in GitHub, frontend build variables, or chat. Preserve the current `hooks.chefoxai.com` route when adding the API hostname.

## API browser authentication

The API issues a `Secure; HttpOnly; SameSite=Lax` session cookie. The frontend sends requests with `credentials: "include"`; it does not read or store the token in localStorage. The frontend and API are same-site subdomains (`chefoxai.com` and `api.chefoxai.com`), while CORS still requires the exact frontend origin.

Set the local API `.env` to the exact production frontend origins:

```env
CORS_ORIGINS=https://chefoxai.com,https://www.chefoxai.com
COOKIE_SECURE=true
```

Do not use `*`. The API trusts one reverse-proxy hop; Nginx forwards Cloudflare's visitor IP for per-IP signup/login throttles. Those counters are in-process and appropriate only for the current single API instance; move them to a shared store before running multiple API replicas.

## Meta Facebook Page connection

Use a **separate new Meta app for Chefox SaaS**. Keep the existing `massanger_automation` app and its GITOS callback on `hooks.chefoxai.com` unchanged; repointing that app's webhook callback would interrupt the existing GITOS workflow. Use a separate test Facebook Page while both automations are active.

Configure these private values in the local `.env` (never commit or paste the secrets):

- `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET`: from the new Chefox Meta app.
- `FACEBOOK_REDIRECT_URI=https://api.chefoxai.com/api/public/facebook/callback`: add this exact URL to the new Meta app's Valid OAuth Redirect URIs.
- `FACEBOOK_VERIFY_TOKEN`: a long random value entered identically in the new Meta app's Webhooks settings.
- `FACEBOOK_TOKEN_ENCRYPTION_KEY`: exactly 64 hexadecimal characters (32 random bytes) used for AES-256-GCM encryption.
- `FACEBOOK_GRAPH_VERSION=v27.0`.
- `FRONTEND_URL=https://chefoxai.com`.

The OAuth flow requests `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata`, and `pages_messaging`. Complete Meta App Review / Advanced Access before allowing customers outside the app's roles to connect. Server-side Graph API calls include Meta's `appsecret_proof`.

Set the new app's Page Webhooks callback URL to:

`https://api.chefoxai.com/api/public/facebook/webhook`

Use the same `FACEBOOK_VERIFY_TOKEN`, subscribe the Page object to `messages`, and ensure the app is subscribed to each connected Page. The API verifies `X-Hub-Signature-256` using the Meta App Secret before forwarding message events.

## Import the shared n8n tenant workflow

1. The API defaults to the private Docker URL `http://n8n:5678/webhook/chefox-tenant-messenger`; keep `N8N_TENANT_WEBHOOK_URL` private.
2. In the private n8n editor, import `automation/n8n/chefox-tenant-messenger.workflow.json`.
3. Create an n8n **Header Auth** credential named `Chefox Internal API` with header `x-chefox-internal-key` and the exact value of `N8N_TENANT_WEBHOOK_SECRET`; select it on all five internal API HTTP Request nodes.
4. Create another Header Auth credential named `Gemini API` with header `x-goog-api-key` and your Gemini API key; select it on `Generate Structured AI Reply`. The shared workflow is pinned to `gemini-3.8-flash` (`v1beta` `generateContent`). Confirm this exact model is available to the same Google AI Studio project/key with one synthetic test request before activating the workflow; model visibility in a list alone does not prove generation access. If the project cannot use it, select a currently supported model available to that project and update the workflow URL plus its CI validator together. n8n stores these credentials encrypted; do not paste real keys into workflow JSON or Git.
5. Test the workflow with a test Page and a test customer before activating it.

The shared workflow handles text-based product questions and multi-turn order collection for Business and Premium packages. Starter supports product replies but not AI order creation. Orders are created transactionally, delivery pricing is calculated from merchant settings, and a Meta message ID prevents duplicate orders on webhook retry. Failed/pending events can be retried from Messenger activity. Attachments, voice/image understanding, courier booking and automated return processing are not included.

Page tokens are stored only as AES-256-GCM ciphertext, IV and authentication tag in PostgreSQL. They are never returned to the browser or written to application logs. Back up the encryption key separately from the database; losing it makes stored Page tokens unrecoverable. Server-side Graph API requests include `appsecret_proof`.

The private API endpoints `/internal/tenant/*` are intentionally not routed by the public Nginx configuration.

## Point GitHub Pages at the API

The Pages workflow defaults to `https://api.chefoxai.com`. Optionally, in GitHub repository settings, open **Secrets and variables → Actions → Variables** and set:

- Name: `CHEFOX_API_URL`
- Value: `https://api.chefoxai.com`

This is a public API origin, not a secret. Re-run the GitHub Pages deployment after changing it.

## Verify

After the Cloudflare route and connector are active:

```bash
curl -i https://api.chefoxai.com/health
curl -i https://api.chefoxai.com/api/plans
curl -i https://api.chefoxai.com/anything-else
curl -i https://hooks.chefoxai.com/
```

Expected: health and plans return 200, while the two unapproved paths return 404. Confirm the existing GITOS webhook still receives a test event. Then test signup/login from `https://chefoxai.com` in a browser; the API session cookie should be HttpOnly and Secure.

If the PC, WSL, Docker, API, or tunnel connector is stopped, the local API will be unavailable. This is a self-hosted MVP, not yet a highly available production service.
