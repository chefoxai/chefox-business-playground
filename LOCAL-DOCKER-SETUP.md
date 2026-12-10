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

## Important limitations

- The local PostgreSQL API now provides signup, login, account overview, plan listing, subscription submission, and admin review endpoints. The existing website UI still needs its Supabase client flows migrated to these endpoints before the complete signup-to-dashboard journey works.
- The PC and Docker must stay running for local API and n8n workflows to work.
- A public HTTPS tunnel is required for Facebook webhooks and for the cloud frontend to call the local API. Do not expose PostgreSQL or the Docker daemon through that tunnel.
- The first database initialization scripts run only when the PostgreSQL data volume is empty.
- Back up the PostgreSQL volume and n8n volume before upgrades or destructive changes.
- Do not add provider API keys, Meta tokens, Gemini keys, or database passwords to frontend code or Git.
