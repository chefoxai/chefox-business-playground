# Chefox AI production launch checklist

This checklist separates code that is already in the repository from account-owned settings that must be completed by the operator. Do not paste API keys, tokens, database passwords or Facebook Page tokens into GitHub issues, chat, screenshots or source files.

## 1. Domain and GitHub Pages

- [x] Confirm that `chefoxai.com` is registered in the Cloudflare account (operator confirmed purchase).
- [x] Confirm that Cloudflare is the authoritative DNS provider (operator-provided DNS screenshot showed the Cloudflare zone).
- [x] Add `chefoxai.com` as the GitHub Pages custom domain for this repository (operator confirmed it is set). The Pages artifact also includes a `CNAME` file containing `chefoxai.com`.
- [ ] Follow the current GitHub Pages domain-verification and DNS instructions in repository Settings → Pages. Do not substitute guessed A-record values.
- [x] Configure `www.chefoxai.com` as an intentional DNS alias to the GitHub Pages host (operator-provided DNS screenshot showed the CNAME). The API CORS allowlist is designed for the apex and www origins only.
- [ ] In repository Settings → Secrets and variables → Actions → Variables, set `CHEFOX_API_URL=https://api.chefoxai.com`.
- [ ] After DNS and API ingress are ready, run the `Deploy Chefox AI to GitHub Pages` workflow manually. This workflow is intentionally manual so a code push cannot publish an unverified production site.

## 2. Public API ingress and local Docker

The existing Cloudflare Tunnel reaches the Nginx webhook proxy. Preserve the current GITOS webhook route and existing n8n data volume.

- [ ] In the named Cloudflare Tunnel, route `api.chefoxai.com` to `http://webhook-proxy:8080`.
- [ ] Keep `hooks.chefoxai.com` routed to the same proxy so the existing GITOS webhook path continues to work.
- [ ] Ensure the API hostname is protected by Cloudflare HTTPS. The Nginx configuration routes only `/health` and `/api/*` for `api.chefoxai.com`; it does not expose PostgreSQL or the n8n editor.
- [ ] Set these exact non-secret origin values in the private local `.env`:
  - `FRONTEND_URL=https://chefoxai.com`
  - `CORS_ORIGINS=https://chefoxai.com,https://www.chefoxai.com`
  - `COOKIE_SECURE=true`
  - `FACEBOOK_REDIRECT_URI=https://api.chefoxai.com/api/public/facebook/callback`
  - `FACEBOOK_GRAPH_VERSION=v27.0`
- [ ] Keep `JWT_SECRET`, `N8N_TENANT_WEBHOOK_SECRET`, PostgreSQL password and n8n encryption key unique and private.
- [ ] Keep `N8N_TENANT_WEBHOOK_URL=http://n8n:5678/webhook/chefox-tenant-messenger` on the private Docker network. Do not expose the n8n editor or PostgreSQL to the public internet.
- [ ] Run `bash scripts/preflight-local-stack.sh --production` only after all production settings are present. It is a read-only preflight and must pass without errors.
- [ ] Deploy the API release using the guarded `scripts/deploy-local-saas-api.sh` process. It creates verified backups and rehearses migrations before replacing only the API container; it is designed to preserve n8n and the existing `n8n_data` volume.

## 3. Transactional email (Resend)

- [ ] Add `chefoxai.com` as a sending domain in Resend.
- [ ] Publish the exact SPF, DKIM and any other verification records Resend provides in the authoritative DNS zone.
- [ ] Wait until Resend marks the domain verified.
- [ ] Create a private Resend API key and set `RESEND_API_KEY` in the local API environment.
- [ ] Set `EMAIL_FROM="Chefox AI <no-reply@chefoxai.com>"` (or another verified sender at `@chefoxai.com`).
- [ ] Restart only the API through the guarded deployment process and test signup, verification resend, password reset and expired/reused token behavior.
- [ ] Do not open public signup until email delivery works. The API now blocks signup when email is not configured and removes an unverified account if the provider rejects the verification email.

## 4. Separate Meta app for Chefox customers

Use a new Meta developer app for Chefox SaaS. Do not reuse or change the existing GITOS automation app.

- [x] Create a separate Chefox AI Meta app (operator confirmed creation); confirm it is under the intended business portfolio and configure Facebook Login for the Web.
- [x] Add `chefoxai.com` as an App Domain (operator-provided Meta settings screenshot/confirmation).
- [ ] Register this exact Valid OAuth Redirect URI in Meta: `https://api.chefoxai.com/api/public/facebook/callback`.
- [ ] Set private `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET` values in the API environment.
- [ ] Generate a strong `FACEBOOK_VERIFY_TOKEN` and a separate random 32-byte key encoded as exactly 64 hexadecimal characters for `FACEBOOK_TOKEN_ENCRYPTION_KEY`.
- [ ] Set the Meta webhook callback URL to `https://api.chefoxai.com/api/public/facebook/webhook` and use the same verify token.
- [ ] Subscribe the Page webhook to `messages` and `messaging_postbacks`.
- [ ] Request the permissions used by the current OAuth flow: `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata` and `pages_messaging`.
- [ ] Complete Meta App Review / Advanced Access for the permissions required by customers outside the app's roles.
- [ ] Test with a dedicated test Page first. Confirm webhook delivery, Page ownership isolation, token encryption, disconnect and reconnect before inviting external customers.

### Additional privacy and deletion gate

- [x] Implement Meta's signed-request Data Deletion Callback at `https://api.chefoxai.com/api/public/facebook/data-deletion`, verify HMAC-SHA256 signatures, map the Facebook Login identity to its Chefox account, erase linked tenant data and return a confirmation code/status URL. CI exercises valid and invalid signatures and linked-account deletion; still register the URL in Meta and run a real test identity after API deployment.
- [x] Implement self-service account deletion at `POST /api/auth/delete-account`: require the current password, revoke connected Page webhook subscriptions, delete tenant workspace data, anonymise support requests and retain anonymised payment ledger entries. The My Account page now exposes the password-confirmed deletion action. CI verifies wrong-password rejection, deletion and anonymised payment retention. Review retention obligations for the applicable business jurisdiction before launch.
- [ ] Test Meta deletion requests against a dedicated real test Facebook identity after deploying the API; confirm the response contains the required confirmation code/status URL and that another tenant's data remains untouched.

## 5. Merchant payments and subscriptions

- [ ] Configure at least one verified payment destination: `PAYMENT_BKASH_NUMBER` and/or `PAYMENT_NAGAD_NUMBER`. For bKash, set `PAYMENT_BKASH_MODE=merchant` for Merchant/PRA destinations; use `send_money` only after bKash confirms the account is eligible for business collections.
- [ ] Verify the account type, destination number and transfer instructions with the payment provider before customers send money. A regular personal Send Money transfer is not the same as a merchant payment; bKash identifies Personal Retail Account as its small-business collection option.
- [ ] Create the first Chefox operator account through normal signup and email verification.
- [ ] Promote only that exact account to the `admin` role using the SQL procedure in [backend/ADMIN-BOOTSTRAP.md](backend/ADMIN-BOOTSTRAP.md).
- [ ] Test a customer payment submission, duplicate transaction rejection, admin approval, renewal and expiry.
- [ ] Be transparent: this MVP uses manual bKash/Nagad review. It does not yet charge cards or automatically renew recurring payments.

## 6. Shared n8n Messenger automation

- [ ] Import `automation/n8n/chefox-tenant-messenger.workflow.json` into the private n8n editor.
- [ ] Configure the workflow's Gemini credentials and the private internal webhook secret to match `N8N_TENANT_WEBHOOK_SECRET`.
- [x] Pin the shared workflow to the currently supported `gemini-3.8-flash` GenerateContent endpoint and add a CI assertion so the placeholder cannot silently return. This does not verify access for the operator's Google AI Studio project.
- [ ] Add the Gemini API key to the encrypted n8n Header Auth credential and run one synthetic GenerateContent request with that exact project/key. Do not assume a model works merely because it appears in a model list. Never store the API key in workflow JSON or Git.
- [ ] Keep the workflow inactive until the model request, internal API calls, safe fallback, customer confirmation, and Messenger send path all pass with a dedicated test Page.
- [ ] Confirm the workflow calls only the private API tenant endpoints and does not trust AI-generated user IDs, product prices, stock or delivery fees.
- [ ] Test with a Chefox test tenant and a dedicated test Facebook Page; verify product replies, multi-turn order collection, explicit customer confirmation and duplicate webhook handling.
- [ ] Activate the workflow only after all tests pass. Per-customer n8n workflow provisioning is still manual in this MVP.

## 7. Final public smoke test

After the public hostnames resolve and HTTPS works, run:

```bash
bash scripts/verify-public-saas.sh
```

The script checks the public frontend, API health, PostgreSQL connectivity, all three plan records and credentialed CORS for both frontend origins. It is read-only.

Then complete a real browser test using separate customer and administrator accounts:

- [ ] Signup → verification email → verify → login → logout.
- [ ] Forgot password → reset → old session invalidated → login with new password.
- [ ] Customer creates products and orders; another customer cannot read or modify them.
- [ ] Delivered orders update analytics and gross profit using saved cost snapshots.
- [ ] Customer submits payment; admin approves; subscription limits are enforced.
- [ ] Customer connects a test Facebook Page; webhook status is active; Messenger flow creates a confirmed order exactly once.
- [ ] Customer disconnects the test Page; its encrypted credential is removed.
- [ ] GITOS's existing webhook, workflow and n8n SQLite data remain unchanged.

## Launch status

- [x] Integrated the consolidated SaaS implementation into `setup/local-docker-backend` through PR #10 (merge commit `3dd0a0636bccf5f2172bc148df4fe91a9f0df5bd`). The PR validation run #902 and GitHub Pages build check #457 passed. This integration is not a merge to `main` and is not a production deployment.
- [x] Merged the explicit bKash Send Money checkout support through PR #23 (merge commit `5a227ca0d21a05d68d041d87dd34701538b74a67`). The follow-up Compose wiring and CI assertion are included in the consolidated release branch.

- [x] Added the public `/data-deletion` route, registered it in the GitHub Pages static router, and linked it from the site footer. CI run #833 passed the frontend tests, API checks, Docker build, Pages build and CNAME artifact validation. The new page is in the Draft PR branch; it is not public until the approved Pages deployment is published.
- [x] Confirmed the separate Chefox AI Meta app has been created by the operator. Meta product setup, OAuth redirect, webhook verification, permissions and review are still pending.

A passing CI run proves the code, disposable PostgreSQL migrations, integration tests, Docker build, Nginx configuration and static Pages artifact build. It does not prove that a real domain, Cloudflare Tunnel, Resend sender, Meta app, merchant account or customer Page is configured. Mark this checklist complete only after those live account tests pass.
