# Chefox AI — Local Docker backend

The frontend is hosted separately on GitHub Pages with the custom domain. This folder adds a local PostgreSQL database for the Chefox SaaS API and keeps n8n on its existing SQLite database in the `chefox_n8n_data` volume. The two data stores are independent.

## Services

- PostgreSQL 16: Chefox SaaS application database only; it is not used by n8n.
- n8n: retains its existing SQLite database in the `chefox_n8n_data` volume. Do not change its database type or remove its volume during SaaS setup.
- API: Node.js service on `127.0.0.1:3001`; health endpoint at `/health`, customer auth/account/subscription endpoints under `/api`.
- n8n: local workflow editor at `http://localhost:5678`.

All host ports bind to loopback only. Do not remove the `127.0.0.1` binding or expose PostgreSQL or the Docker daemon directly to the internet.

## First-time setup (Ubuntu / WSL)

1. Copy `.env.example` to `.env` only if you are creating a new local environment. For an existing environment, preserve its current values and add only the missing variables.
2. Set `JWT_SECRET` to a unique random value of at least 32 characters. Do not reuse the PostgreSQL password or n8n encryption key. Set `CORS_ORIGINS` to the exact frontend origins, normally `https://chefoxai.com,https://www.chefoxai.com`, and keep `COOKIE_SECURE=true` for HTTPS. Keep `.env` private; never commit it.
3. Run `docker compose config --quiet` before applying any changes. Then use `docker compose up -d --build api` to rebuild only the API service; do not remove volumes.
4. Check with `docker compose ps`.
5. Test the API using `curl http://localhost:3001/health` and `curl http://localhost:3001/api/plans`.
6. Open n8n at `http://localhost:5678`. Its existing owner account and workflows should remain in place.

## Authentication security\n\n- Customer sessions are stored in an API-issued `HttpOnly; Secure; SameSite=Lax` cookie; frontend JavaScript does not read or store session tokens.\n- The API enables credentialed CORS only for exact origins in `CORS_ORIGINS`; do not use `*`. Authenticated write requests also validate the browser `Origin`.\n- Keep the API on HTTPS in production. `COOKIE_SECURE=true` is the default; set it to `false` only for isolated local HTTP development.\n- Existing browser bearer-token sessions are not migrated; users will need to sign in again after this update.\n\n## Connect the GitHub Pages frontend

1. Create a GitHub Actions repository variable named `CHEFOX_API_URL` with the public HTTPS origin of the Chefox API (no trailing slash). Do not use `localhost` or `127.0.0.1` for customers.
2. Set `CORS_ORIGINS` in the API `.env` to the exact frontend origins, for example `https://chefoxai.com,https://www.chefoxai.com` (origins only; no paths).
3. The Pages workflow injects `CHEFOX_API_URL` into `VITE_CHEFOX_API_URL` at build time. Re-run the GitHub Pages deployment after setting the variable.
4. The API must be reachable over HTTPS from the browser. A temporary tunnel can be used for testing, but a rotating quick-tunnel URL requires updating both the GitHub variable and API CORS setting after it changes.
5. Keep the n8n editor private. Expose only the required webhook endpoint through a separately configured, access-controlled tunnel or reverse proxy.

Public signup always creates a normal user. Never grant admin based on an email address supplied during signup. After creating the trusted owner account, grant admin only from a trusted database administrator session, for example:

```sql
UPDATE chefox.users SET role = 'admin' WHERE email = 'owner@example.com';
```

Verify the exact email and affected row before running this statement. Never expose database credentials, admin controls, or Meta page tokens in frontend code or Git.

## Optional Cloudflare Tunnel for the API\n\nThe Compose file includes an opt-in `cloudflared` profile. It is not started by normal Compose commands and it routes only to the API container; it does not expose PostgreSQL or the n8n editor.\n\n1. In Cloudflare Zero Trust, create a named Cloudflare Tunnel and copy its tunnel token.\n2. Add the token to the existing local `.env` as `CLOUDFLARE_TUNNEL_TOKEN=...`. Never paste it into chat or commit it.\n3. In the tunnel public-hostname settings, route `api.chefoxai.com` to `http://api:3001` (the Docker Compose service name). Do not create a public hostname for `postgres` or `n8n`.\n4. Start only the optional connector with `docker compose --profile tunnel up -d cloudflared`. The API remains bound to `127.0.0.1:3001` on the Windows/WSL host; Cloudflare Tunnel reaches it over the private Compose network.\n5. Set GitHub Actions repository variable `CHEFOX_API_URL` to `https://api.chefoxai.com`, then redeploy Pages. Keep `CORS_ORIGINS=https://chefoxai.com,https://www.chefoxai.com` and `COOKIE_SECURE=true`.\n6. Verify `https://api.chefoxai.com/health` and `https://api.chefoxai.com/api/plans` before enabling customer signup.\n\nIf you stop the Cloudflare Tunnel container or turn off the PC, the API will no longer be reachable.\n\n## Important limitations

- Signup, login, account overview, plan listing, manual bKash/Nagad payment submission, and admin payment review are implemented in the local API/frontend code, but they are not a complete production billing integration.
- Facebook OAuth/token exchange, automatic n8n workflow provisioning, and password-reset email delivery are not implemented yet.
- The PC and Docker must stay running for the local API and n8n workflows to work.
- Back up both the PostgreSQL volume and the n8n SQLite volume before upgrades. The Chefox migration only changes the `chefox` application schema; it does not connect to, migrate, or alter n8n's SQLite database.
- Do not add provider API keys, Meta tokens, Gemini keys, or database passwords to frontend code or Git.
