# Chefox AI SaaS roadmap

## Product implementation
- [x] Branded public marketing website and responsive GitHub Pages build
- [x] PostgreSQL-backed customer signup/login with HttpOnly cookie sessions and recorded Terms/Privacy consent version
- [x] Mandatory email verification, resend flow and Resend-based password recovery
- [x] Single-use, expiring verification/reset tokens; session revocation on password reset and logout
- [x] BDT Starter, Business and Premium packages with monthly/yearly periods
- [x] bKash/Nagad transaction submission and admin approval workflow
- [x] Atomic per-tenant product, Page and monthly AI quota enforcement; serialized plan approval
- [x] Tenant-isolated product catalog, cost price and stock management
- [x] Tenant-isolated orders, inventory reservation, cancellation and return controls
- [x] Merchant-configured flat delivery fee and free-delivery threshold, applied server-side
- [x] Dashboard overview, sales analytics, gross profit and subscription history
- [x] Meta OAuth flow, encrypted Facebook Page token storage and customer Page disconnect
- [x] Global Facebook Page ownership enforcement to prevent cross-customer Page sharing
- [x] Signed Meta webhook verification, event deduplication and tenant-aware Messenger handoff
- [x] Shared n8n workflow template for Bengali-first product Q&A and multi-turn order collection
- [x] Customer support request submission and admin triage inbox
- [x] Versioned PostgreSQL migrations, backup script and automated CI integration tests
- [x] Restricted Cloudflare/Nginx ingress configuration for API and GITOS webhook

## Before real customer launch
- [ ] Configure `api.chefoxai.com` on the existing Cloudflare Named Tunnel; preserve `hooks.chefoxai.com`
- [ ] Add production Meta App ID/Secret, callback, verify token and AES-256-GCM encryption key to the private local `.env`
- [ ] Complete Meta App Review / Advanced Access for the required Page permissions
- [ ] Configure a verified Resend sender and test signup verification, resend, password reset and session revocation
- [ ] Import the shared n8n workflow into the private local n8n editor, set the internal secret and Gemini credential/model, test with a test Page, then activate it
- [ ] Apply the reviewed SaaS backend migrations to the local PostgreSQL database after a verified backup; preserve the existing n8n SQLite volume
- [ ] Verify public API health, plans, browser signup/login cookies, Meta OAuth callback and signed webhook round-trip
- [ ] Test a real Messenger product question and order end-to-end, including stock deduction and customer reply
- [ ] Configure GitHub Pages custom domain in repository settings, complete apex/www DNS and set the production API URL; deploy only after the API hostname is live
- [ ] Review legal business identity/contact details, refund/cancellation terms, Privacy Policy and Terms before public signup
- [ ] Verify admin bootstrap, payment review, database restore procedure and key backup/rotation plan
- [ ] Add monitoring, alerting, automated off-device backups and a documented recovery procedure

## Current MVP boundaries
- bKash/Nagad are manually reviewed; automatic recurring card billing is not enabled.
- Messenger supports text-based product Q&A and order collection; attachments, voice/image understanding and human handover are not enabled.
- Facebook post publishing, courier booking/management and AI customer insights are future features; automated returns are not integrated.
- Account deletion is handled through support requests; self-service deletion is not yet available.
- Gross profit excludes delivery costs, payment fees, ads and other operating expenses.
- The API, PostgreSQL, n8n and Cloudflare Tunnel currently depend on the user's local PC and network remaining online; this is not yet highly available production hosting.
