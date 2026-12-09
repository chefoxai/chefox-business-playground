# Chefox AI — Local Docker backend

The current frontend remains hosted separately. This folder adds a local PostgreSQL database, a small API health-check service, and n8n.

## Services

- PostgreSQL 16: application database; n8n uses its own `n8n` schema in the same database.
- API: Node.js service on `127.0.0.1:3001`; health endpoint at `/health`.
- n8n: local workflow editor at `http://localhost:5678`.

All host ports bind to loopback only. Do not remove the `127.0.0.1` binding or expose PostgreSQL directly to the internet.

## First-time setup (Ubuntu / WSL)

1. Copy `.env.example` to `.env`.
2. Replace `POSTGRES_PASSWORD` and `N8N_ENCRYPTION_KEY` with different, long random values. Keep `.env` private; never commit it.
3. From the repository root, run `docker compose up -d --build`.
4. Check with `docker compose ps`.
5. Test the API using `curl http://localhost:3001/health`.
6. Open n8n at `http://localhost:5678` and create its owner account.

## Important limitations

- This is a local development deployment, not yet a production-ready multi-tenant SaaS.
- The PC and Docker must stay running for local API and n8n workflows to work.
- A public HTTPS tunnel is required for Facebook webhooks and for the cloud frontend to call the local API. Do not expose PostgreSQL or the Docker daemon through that tunnel.
- The first database initialization scripts run only when the PostgreSQL data volume is empty.
- Back up the PostgreSQL volume and n8n volume before upgrades or destructive changes.
- Do not add provider API keys, Meta tokens, Gemini keys, or database passwords to frontend code or Git.
