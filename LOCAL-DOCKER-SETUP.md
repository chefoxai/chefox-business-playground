# Chefox AI — Local Docker backend and production tunnel

The frontend is hosted on GitHub Pages. The Chefox API and PostgreSQL database run in local Docker on the Windows/WSL machine. n8n remains on its existing SQLite database and the **external Docker volume named `n8n_data`**. The API database and n8n database are independent.

## Services and network boundaries

- PostgreSQL 16: Chefox SaaS data only; host binding is `127.0.0.1:5432`.
- API: Node.js service on `127.0.0.1:3001`; health at `/health`; customer endpoints under `/api`.
- n8n: local editor at `http://localhost:5678`; host binding is loopback only; existing SQLite volume is `n8n_data`.
- `docker-compose.webhook.yml`: adds the Nginx `webhook-proxy` and the existing named Cloudflare Tunnel container. The tunnel sends both public hostnames to `http://webhook-proxy:8080`. The proxy uses Docker DNS at request time so the GITOS webhook route can start independently of API health; n8n also remains independent of PostgreSQL because it uses its existing SQLite volume.
- Nginx routes only the exact GITOS webhook path on `hooks.chefoxai.com`, and `/health` plus `/api/*` on `api.chefoxai.com`. It does not expose the n8n editor, PostgreSQL, Docker socket, or private `/internal/*` API routes.

**Never** run `docker compose down -v`, delete Docker volumes, replace the n8n volume, or change n8n to PostgreSQL as part of the Chefox SaaS setup.

## Existing environment setup

1. Preserve the existing private `.env`. Do not replace it with `.env.example`; add only missing variables.
2. Ensure `POSTGRES_PASSWORD`, `JWT_SECRET` (32+ random characters), and `N8N_ENCRYPTION_KEY` are set. Do not reuse the same secret for different purposes.
3. Keep `CORS_ORIGINS=https://chefoxai.com,https://www.chefoxai.com` and `COOKIE_SECURE=true` for the public HTTPS site.
4. Set `N8N_TENANT_WEBHOOK_SECRET` to a different random value of at least 32 characters. The same value is used in the private n8n workflow's internal HTTP Request nodes.
5. For Meta OAuth, configure `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_REDIRECT_URI=https://api.chefoxai.com/api/public/facebook/callback`, `FACEBOOK_VERIFY_TOKEN`, and `FACEBOOK_TOKEN_ENCRYPTION_KEY` (exactly 64 hexadecimal characters / 32 random bytes). Keep these values private.
6. Configure Resend with a verified `chefoxai.com` sender, `RESEND_API_KEY`, and `EMAIL_FROM="Chefox AI <no-reply@chefoxai.com>"`. These values are passed into the API container for signup verification and password recovery.
7. Set `PAYMENT_BKASH_NUMBER` and/or `PAYMENT_NAGAD_NUMBER` to verified Chefox payment destinations. Set `PAYMENT_BKASH_MODE=merchant` for a Merchant or Personal Retail Account destination; `send_money` changes the checkout instructions to Send Money and must only be enabled after bKash confirms the selected account is eligible for business collections. Never label Send Money as Merchant Payment.
8. Use `docker compose config --quiet` and `docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel config --quiet` before applying changes.
9. Before upgrades, run `bash scripts/backup-local-stack.sh`. It creates a PostgreSQL dump and an archive of the existing `n8n_data` volume under `./backups/`; those files are gitignored. Store backups and the Facebook encryption key in separate encrypted locations.

The Compose definition marks `n8n_data` as an external volume on purpose. If that volume is missing, stop rather than allowing Compose to create a new empty n8n volume. If API startup stops on migration 014 because an older draft left a plaintext Facebook token table, follow the guarded recovery instructions in [backend/ADMIN-BOOTSTRAP.md](backend/ADMIN-BOOTSTRAP.md); do not bypass the migration or print token values.

## Non-destructive preflight

Run the local preflight before changing the stack:

```bash
bash scripts/preflight-local-stack.sh
```

Before a real customer launch, run the stricter production check:

```bash
bash scripts/preflight-local-stack.sh --production
```

The script checks private `.env` values without printing them, validates Docker Compose, and confirms the existing external `n8n_data` volume is present. It does not start containers, apply migrations, modify volumes, or change credentials. Production mode also requires the Meta app, Resend sender, Cloudflare Tunnel token, and at least one merchant payment destination.


## Guarded one-command SaaS API rollout

After the private `.env` contains the required local secrets and the existing API, PostgreSQL and n8n containers are running, use:

```bash
bash scripts/deploy-local-saas-api.sh
```

The script fetches the validated `feat/chefox-saas-consolidated` release into a temporary Git worktree, so it does not switch branches, stash changes, overwrite local files, or replace the existing `.env`. It checks that the running API, PostgreSQL and n8n containers belong to the same Compose project and that the external `n8n_data` volume exists. It then runs the non-destructive preflight, backs up PostgreSQL and the n8n SQLite volume, validates both archives, and rehearses every database migration plus the API integration tests against a disposable database restored from the backup.

Only after the restore rehearsal succeeds does it rebuild and replace the API container with `--no-deps`. It verifies the API health and plan catalog and confirms the existing PostgreSQL, n8n, webhook proxy and named tunnel containers were not recreated. The original Git working tree and uncommitted files are left in place. Backups remain under the ignored `backups/saas-rollout-*/` directory.

The script deliberately stops without deploying if any prerequisite or backup test fails. It does not configure DNS, Meta App Review, Resend, payment merchant numbers, import n8n workflows, or deploy GitHub Pages; those require account-owner setup and separate end-to-end checks. Never bypass a failed preflight or migration rehearsal by deleting data or volumes.

## Start or update the local services

For a new installation, after confirming that the external `n8n_data` volume exists and the `.env` is configured:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel up -d --build
```

After a Windows/WSL restart, bring up the complete existing stack with the same overlay and profile so Compose recognizes the webhook proxy and GITOS tunnel as managed services:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel up -d
```

Do not use `--remove-orphans` to silence an orphan warning until you have confirmed which Compose file owns each running service; the proxy and named tunnel are required for the existing GITOS webhook and Chefox API ingress.

For an API-only code update, rebuild only the API service:

```bash
docker compose -f docker-compose.yml -f docker-compose.webhook.yml --profile webhook-tunnel up -d --build api
```

Check `docker compose ps`, then test `curl http://localhost:3001/health` and `curl http://localhost:3001/api/plans`. Do not stop or recreate n8n unless there is a separate, deliberate n8n maintenance task.

## GitHub Pages custom domain

The static frontend is built at the domain root (`/`) for `chefoxai.com`. Because
this repository deploys with a custom GitHub Actions workflow, set the custom domain
in GitHub itself; an artifact `CNAME` file does not configure the Pages domain.

1. In the repository, open **Settings → Pages → Custom domain**, enter
   `chefoxai.com`, and save. GitHub recommends verifying ownership under your
   account/organization **Settings → Pages → Add a domain** before configuring DNS.
2. In Cloudflare DNS, point the apex domain to GitHub Pages with these four A records. Set the apex and `www` records to **DNS only (grey cloud)** while GitHub verifies the domain and provisions its TLS certificate; do not route the frontend through the Cloudflare Tunnel:

   | Type | Name | IPv4 address |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |

3. Add `CNAME` for `www` pointing to `chefoxai.github.io` (do not include a
   repository path). GitHub can then redirect between the apex and `www` hostnames.
4. Wait for DNS propagation and GitHub's certificate provisioning, then enable
   **Enforce HTTPS** in Settings → Pages.
5. Keep `api.chefoxai.com` and `hooks.chefoxai.com` on the existing Cloudflare
   Tunnel; do not point those hostnames at GitHub Pages.

**Important: do not open customer signup or authenticated dashboard testing on the temporary
`https://chefoxai.github.io/chefox-business-playground/` URL.** The API uses Secure,
HttpOnly, SameSite=Lax session cookies. The GitHub Pages hostname and `api.chefoxai.com`
are different sites, so browsers will not send those Lax cookies on cross-site API fetches.
Complete the custom-domain setup first and serve the frontend from `https://chefoxai.com`
(or `https://www.chefoxai.com`), with the matching exact origins in `CORS_ORIGINS`.
The Pages build should use `VITE_CHEFOX_API_URL=https://api.chefoxai.com`. Do not weaken
cookie SameSite/Secure settings to make the temporary GitHub Pages hostname work.

Official guide: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site

## Existing Cloudflare named tunnel

Use the existing `chefox-production` tunnel and the `gitos-webhook-tunnel` service in the overlay. Both public hostnames must target the same private Nginx proxy:

- `hooks.chefoxai.com` → `http://webhook-proxy:8080` (preserve the current GITOS route).
- `api.chefoxai.com` → `http://webhook-proxy:8080` (add this hostname; do not point it directly to the API container).

Nginx selects the correct upstream by hostname. Keep the tunnel token in `.env`; never paste it into chat or commit it. Verify `https://api.chefoxai.com/health` and `https://api.chefoxai.com/api/plans` after the Cloudflare route is added.

The GitHub Pages deployment defaults to `https://api.chefoxai.com` if the optional `CHEFOX_API_URL` repository variable is absent. Set that variable only if a different API origin is intentionally used. Redeploy Pages after changing the API origin.

After the custom domain, API hostname and HTTPS are configured, run the read-only public smoke test from the WSL repository:

```bash
bash scripts/verify-public-saas.sh
```

It checks the public frontend, API/PostgreSQL health, the Starter/Business/Premium plan catalog, and credentialed CORS for both frontend origins. It does not modify DNS, containers, credentials, or data. Do not run it before the public hostnames are live; it is a launch verification, not a setup command.

## Meta and n8n tenant automation

- Create a **separate Meta app for Chefox SaaS** and put that app's ID/secret in the Chefox `.env`. Keep the existing `massanger_automation` app and its GITOS webhook callback (`hooks.chefoxai.com`) unchanged; changing that app's callback would interrupt the existing GITOS workflow.
- Add `https://api.chefoxai.com/api/public/facebook/callback` to the new Chefox app's Valid OAuth Redirect URIs.
- Configure the new app's Page Webhooks callback as `https://api.chefoxai.com/api/public/facebook/webhook`, with the same `FACEBOOK_VERIFY_TOKEN`. Subscribe the Page object to `messages`; complete Meta App Review / Advanced Access for Page permissions before accepting customers outside the app roles.
- Test with a separate test Facebook Page first. Do not connect GITOS to both apps while both automations are active, or customers may receive duplicate AI replies.
- The API stores Page access tokens only as AES-256-GCM ciphertext, IV and authentication tag. Losing the encryption key makes stored tokens unrecoverable.
- Import `automation/n8n/chefox-tenant-messenger.workflow.json` into the private n8n editor. Create encrypted n8n Header Auth credentials for the internal API (`x-chefox-internal-key` = `N8N_TENANT_WEBHOOK_SECRET`) and Gemini (`x-goog-api-key` = your Gemini API key), select them on the corresponding HTTP Request nodes, choose a currently supported Gemini model, test with a test Page, then activate the workflow.
- The shared workflow handles text-based product Q&A and multi-turn order collection. Attachments, voice/image understanding, automated returns and human handover are not included in this MVP.

## Authentication and limitations

New customer signup requires a single-use email verification link (24-hour expiry); password recovery uses a single-use reset link (30-minute expiry). Both are sent through Resend. Verify `chefoxai.com` (or your chosen sender subdomain) in Resend, then set `RESEND_API_KEY` and `EMAIL_FROM` in the private `.env`. Password reset and logout revoke existing sessions. Keep the Resend key out of Git and browser code.

- Customer sessions use `HttpOnly; Secure; SameSite=Lax` cookies. Credentialed CORS is restricted to exact origins in `CORS_ORIGINS`; authenticated browser writes validate `Origin`.
- bKash/Nagad payments are submitted for manual admin review. Automatic recurring card billing is not implemented.
- Email verification and password recovery use Resend with single-use, expiring tokens; configure `RESEND_API_KEY` and a verified `EMAIL_FROM` sender in `.env`. Courier booking and self-service account deletion are not implemented.
- Merchants can configure a flat delivery fee and a free-delivery threshold; the API calculates charges server-side. Gross profit excludes delivery expenses, payment fees, advertising and other operating costs.
- The PC, Docker services, network connection and named Cloudflare Tunnel must remain running for the public API, Meta callback and n8n automation to work.
