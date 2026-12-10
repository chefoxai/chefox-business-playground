# Chefox AI — Local Docker backend

The current frontend remains hosted separately. This folder adds a local PostgreSQL database, a small API health-check service, and n8n.

## Services

- PostgreSQL 16: application database; n8n uses its own `n8n` schema in the same database.
- API: Node.js service on `127.0.0.1:3001`; health endpoint at `/health`, local PostgreSQL auth and account endpoints under `/api`.
- n8n: local workflow editor at `http://localhost:5678`.

All host ports bind to loopback only. Do not remove the `127.0.0.1` binding or expose PostgreSQL directly to the internet.

## First-time setup (Ubuntu / WSL)

1. Copy `.env.example` to `.env`.
2. Replace `POSTGRES_PASSWORD`, `N8N_ENCRYPTION_KEY`, and `JWT_SECRET` with three different random values (JWT secret at least 32 characters). Set `CORS_ORIGINS` to your exact GitHub Pages origin. Keep `.env` private; never commit it.
3. From the repository root, run `docker compose up -d --build`.
4. Check with `docker compose ps`.
5. The API applies the idempotent Chefox schema migration at startup. Test it using `curl http://localhost:3001/health` and `curl http://localhost:3001/api/plans`.
6. Open n8n at `http://localhost:5678` and create its owner account.

## Connect the GitHub Pages frontend

1. Create a GitHub Actions repository variable named `CHEFOX_API_URL` with the public HTTPS origin of the Chefox API (no trailing slash). Do not use `localhost` or `127.0.0.1` for customers.
2. Set `CORS_ORIGINS` in the API `.env` to the exact Pages origin, for example `https://chefoxai.github.io` (origin only; no repository path).
3. The Pages workflow injects `CHEFOX_API_URL` into `VITE_CHEFOX_API_URL` at build time. Re-run the GitHub Pages deployment after setting the variable.
4. The API must be reachable over HTTPS from the browser. A temporary tunnel can be used for testing, but a rotating quick-tunnel URL requires updating both the GitHub variable and API CORS setting after it changes.

To make an existing account an administrator, either include its email in the server-only `ADMIN_EMAILS` before signup, or run a trusted SQL update against `chefox.users` from the database administrator session. Never expose database credentials or admin controls in the frontend.

## Important limitations

- The local PostgreSQL API now provides signup, login, account overview, plan listing, subscription submission, and admin review endpoints. The existing website UI still needs its Supabase client flows migrated to these endpoints before the complete signup-to-dashboard journey works.
- The PC and Docker must stay running for local API and n8n workflows to work.
- A public HTTPS tunnel is required for Facebook webhooks and for the cloud frontend to call the local API. Do not expose PostgreSQL or the Docker daemon through that tunnel.
- The first database initialization scripts run only when the PostgreSQL data volume is empty.
- Back up the PostgreSQL volume and n8n volume before upgrades or destructive changes.
- Do not add provider API keys, Meta tokens, Gemini keys, or database passwords to frontend code or Git.
