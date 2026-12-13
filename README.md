# Chefox AI

Chefox AI is an ecommerce SaaS workspace for Facebook-first businesses. The current MVP includes customer accounts, subscription/payment review, a tenant-scoped product catalog, order and inventory management, sales analytics, gross-profit reporting, Facebook Page connection, and a shared n8n Messenger workflow.

## Stack

- Frontend: React, TypeScript, TanStack Router, Vite; deployable to GitHub Pages.
- API: Node.js and Express.
- Database: PostgreSQL 16 for Chefox customer, product, order, subscription and integration records.
- Automation: self-hosted n8n.
- Existing n8n data: SQLite on the external Docker volume `n8n_data`. Do not replace this volume or migrate n8n to PostgreSQL as part of the Chefox API setup.
- Public ingress: existing Cloudflare Tunnel to Nginx; the proxy routes only the exact GITOS webhook and the Chefox API host.

## Customer features

- Signup with required Terms/Privacy acceptance, one-time email verification, login with HttpOnly cookie sessions, and Resend-powered password recovery.
- Manual bKash/Nagad payment submission and admin approval.
- Monthly/yearly package validity and plan quotas.
- Customer-owned product catalog, selling price, unit cost and stock.
- Customer-owned orders, stock reservation, cancellation and re-opening controls, with merchant-configured flat delivery pricing and free-delivery thresholds.
- Sales analytics and gross profit from saved order-item cost snapshots.
- Merchant-configured flat delivery fees and free-delivery thresholds.
- Public support requests with an admin triage inbox, including account deletion requests.
- Meta OAuth, encrypted Page-token storage, signed webhook verification, global Page ownership, event deduplication and usage quotas. Use a separate Meta app for Chefox SaaS; preserve the existing GITOS automation app.
- Shared n8n workflow template for tenant-aware Messenger product replies and multi-turn order collection, with message-ID idempotency to prevent duplicate orders.
- Persistent customer support requests and administrator triage.

## Development

```sh
bun install
bun run dev
bun run test
bun run build:pages --base /chefox-business-playground/
node --check backend/src/server.js
node backend/scripts/validate-n8n-workflow.mjs
```

The GitHub Actions workflow also starts a disposable PostgreSQL service and tests migration idempotency, customer isolation, products, orders, stock handling, subscription approval, Messenger conversation/order APIs, Page disconnection, Meta webhook signatures, Compose/Nginx configuration, and both frontend/API builds.

## Local Docker deployment

See [LOCAL-DOCKER-SETUP.md](LOCAL-DOCKER-SETUP.md) for the existing WSL/Docker architecture, external SQLite volume safety, backup script and named Cloudflare Tunnel. See [PRODUCTION-LAUNCH-CHECKLIST.md](PRODUCTION-LAUNCH-CHECKLIST.md) for the complete domain, Cloudflare, Resend, Meta, payments, n8n and live smoke-test sequence. See [META-APP-SETUP.md](META-APP-SETUP.md) for the separate Meta app, permissions, review and end-to-end test checklist.

Before deployment, run `bash scripts/preflight-local-stack.sh` for a non-destructive local check, or add `--production` for a strict launch-readiness check. The script validates private environment configuration, Docker Compose and the existing `n8n_data` volume without changing them.

Before any upgrade, create a backup:

```sh
bash scripts/backup-local-stack.sh
```

Never run `docker compose down -v` or remove the `n8n_data` volume during SaaS deployment.

## Security notes

- Never commit `.env`, database passwords, JWT secrets, Meta app secrets, Gemini keys, tunnel tokens or the Facebook token-encryption key.
- Facebook Page tokens are stored using AES-256-GCM encryption; the encryption key must be backed up separately from PostgreSQL.
- Private n8n API endpoints require a separate shared secret and are not routed through public Nginx.
- The n8n editor, PostgreSQL and Docker socket must remain private.
- Public customer signup always creates a normal user. Bootstrap the trusted admin separately using [backend/ADMIN-BOOTSTRAP.md](backend/ADMIN-BOOTSTRAP.md).

## MVP limitations

- bKash/Nagad payments are manually reviewed; automatic recurring card billing is not implemented.
- Meta App Review / Advanced Access and the local environment secrets must be configured before external customer Pages can connect.
- The shared n8n workflow must be imported, configured and activated in the private n8n editor before AI replies and Messenger order collection run.
- Facebook post publishing, courier booking/management, AI customer insights, Messenger attachments, voice/image understanding, human handover and automated returns are not implemented yet; upcoming features are labeled as coming soon.
- Gross profit excludes delivery charges, payment fees, advertising and other operating expenses.
- Email verification and password recovery require a verified Resend sender plus private `RESEND_API_KEY` and `EMAIL_FROM` settings; self-service account deletion is not implemented.
- The local PC, Docker services and Cloudflare Tunnel must stay online for the public API and automations to work.
