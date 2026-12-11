# Chefox AI — Local Docker backend and domain deployment

This deployment keeps the frontend on GitHub Pages and runs the API, PostgreSQL, n8n, and Cloudflare Tunnel connector on the owner's Windows/WSL2 Docker host.

## Public URLs

- Website: `https://chefoxai.com` (GitHub Pages)
- API: `https://api.chefoxai.com` (Cloudflare Tunnel → `api:3001`)
- n8n webhooks: `https://hooks.chefoxai.com` (Cloudflare Tunnel → Caddy webhook gateway → n8n)
- n8n editor: `http://localhost:5678` only

PostgreSQL is private. Do not add a public hostname for PostgreSQL, the Docker daemon, or the n8n editor.

## Docker services

- PostgreSQL 16: application schema `chefox` and separate n8n schema `n8n`.
- API: Node.js service on `127.0.0.1:3001`.
- n8n: editor on `127.0.0.1:5678`; its external webhook base URL is `https://hooks.chefoxai.com/`.
- `webhook-gateway`: Caddy only forwards `/webhook/*`, `/webhook-test/*`, and `/webhook-waiting/*` to n8n. All other paths return 404.
- `cloudflared`: runs a remotely-managed Cloudflare Named Tunnel using a token stored only in the local `.env`.

All host ports remain bound to loopback. The Cloudflare connector reaches API and gateway over the private Compose network.

## First-time setup (Ubuntu / WSL)

1. Copy `.env.example` to `.env`.
2. Set unique strong values for `POSTGRES_PASSWORD`, `N8N_ENCRYPTION_KEY`, and `JWT_SECRET` (at least 32 random characters). Set `ADMIN_EMAILS` to the email you will use for the first administrator account.
3. In Cloudflare Zero Trust, create a remotely-managed tunnel named `chefox-production`. Choose Docker as the connector environment and copy its token directly into `CLOUDFLARED_TUNNEL_TOKEN` in the local `.env`. Do not send the token in chat, screenshots, or GitHub.
4. In that tunnel's published application routes, add:
   - Hostname `api.chefoxai.com` → service `http://api:3001`
   - Hostname `hooks.chefoxai.com` → service `http://webhook-gateway:80`
   Cloudflare creates the corresponding proxied DNS records. The connector and origin services must remain on this Compose network.
5. Run `docker compose config --quiet`, then `docker compose up -d --build`.
6. Check `docker compose ps`, `curl http://localhost:3001/health`, and `curl https://api.chefoxai.com/health`.
7. Open n8n at `http://localhost:5678`. The editor is not routed through Cloudflare. Existing Messenger workflows should keep their current webhook path; update their production webhook URL to `https://hooks.chefoxai.com/webhook/<your-existing-path>` after testing.
8. Confirm that `https://hooks.chefoxai.com/` returns 404 and that a real test webhook works. This verifies the editor root is not publicly exposed.

## GitHub Pages custom domain

1. In the repository `chefoxai/chefox-business-playground`, open Settings → Pages and set the custom domain to `chefoxai.com` before changing DNS.
2. In Cloudflare DNS, configure the GitHub Pages apex A records:
   - `185.199.108.153`
   - `185.199.109.153`
   - `185.199.110.153`
   - `185.199.111.153`
3. Add `www` as a CNAME to `chefoxai.github.io` if you want the www alias. Avoid conflicting apex A/AAAA records. Start with DNS-only while GitHub provisions the HTTPS certificate; then verify GitHub Pages HTTPS before changing proxy settings.
4. In repository Settings → Secrets and variables → Actions → Variables, create `CHEFOX_API_URL` = `https://api.chefoxai.com`.
5. Set the API `CORS_ORIGINS` to the exact website origins in `.env`: `https://chefoxai.com,https://www.chefoxai.com`. Recreate the API container after changing it: `docker compose up -d --force-recreate api`.
6. Run the GitHub Pages deployment workflow after setting the variable and custom domain.

## Startup and recovery

All services use `restart: unless-stopped`. Enable Docker Desktop → Settings → General → Start Docker Desktop when you sign in, and enable WSL integration for the Ubuntu distribution. The PC must be powered on and online for local API and automations to serve customers. Test a full Windows restart before announcing production availability.

## Security and production limitations

- Never expose PostgreSQL, Docker, or the n8n editor publicly.
- The Caddy gateway only forwards webhook paths; it does not expose the n8n UI or REST editor endpoints.
- Keep all credentials and provider tokens in local environment variables or an appropriate secret store, never in frontend code or Git.
- Back up both PostgreSQL and n8n volumes before upgrades.
- This stack is an initial self-hosted deployment, not high availability. If the PC or internet is offline, API and automation stop.
- Before accepting paying customers, finish Meta OAuth callback/token handling, workflow provisioning per customer, password reset/email verification, payment verification, rate limiting, security review, and end-to-end tests. Manual bKash/Nagad transaction-ID review is not automatic payment processing.
