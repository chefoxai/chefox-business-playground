# Chefox SaaS backend: safe database and admin setup

## Database migrations

The API applies numbered SQL migrations during startup. It records each applied version in
`chefox.schema_migrations` and uses a PostgreSQL advisory lock so concurrent API instances
cannot apply the same migration at the same time.

The initial migration (`001_chefox_core`) is idempotent. If this runner is introduced to a
database that already has the Chefox tables but no migration history, it applies the initial
migration once to create the tracking record. The SQL uses `IF NOT EXISTS` and an upsert for
the package seed data; it does not drop existing Chefox tables or rows.

Before applying this backend to any existing or production database:
1. Take and verify a restorable database backup.
2. Test the migration against a disposable copy of that database.
3. Keep the API stopped if migration startup reports an error; do not delete the migration
   record or database objects to force a startup.

## First administrator account

Public signup always assigns the `user` role. Never add an admin-email allowlist to public
signup and never expose an admin-registration endpoint.

1. Create the intended administrator account through the normal signup page and complete the email verification link.
2. Connect to the PostgreSQL service using the project's existing local Compose environment:

   ```sh
   docker compose exec postgres sh -lc 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
   ```

3. At the interactive PostgreSQL prompt, promote only that exact account:

   ```sql
   UPDATE chefox.users
   SET role = 'admin'
   WHERE email = lower('YOUR-ADMIN-EMAIL@example.com')
     AND role = 'user'
   RETURNING id, email, role;
   ```

4. Confirm exactly one row was returned with the intended email and `admin` role, then exit
   with `\q`. If zero or more than one row is returned, stop and investigate; do not broaden
   the update condition.

The admin middleware reads the current role from PostgreSQL on every admin request, so a
demotion takes effect immediately even if the account still has a valid session cookie.
Keep database credentials private and restrict shell/database access to trusted operators.

## Facebook Page credentials and Meta OAuth

The current backend implements customer-authorized Facebook OAuth, one-time state validation,
long-lived user-token exchange, Page discovery, AES-256-GCM encryption of Page access tokens,
Page webhook subscription, signed webhook verification, and tenant-scoped Page disconnection.

Required private API environment values:

- `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET` from the Meta app.
- `FACEBOOK_REDIRECT_URI=https://api.chefoxai.com/api/public/facebook/callback`, registered
  exactly in the Meta app's Valid OAuth Redirect URIs.
- `FACEBOOK_VERIFY_TOKEN`, shared with Meta Webhooks.
- `FACEBOOK_TOKEN_ENCRYPTION_KEY`, exactly 64 hexadecimal characters (32 random bytes).
- `FACEBOOK_GRAPH_VERSION=v27.0` and `FRONTEND_URL=https://chefoxai.com`.

The Page webhook callback is
`https://api.chefoxai.com/api/public/facebook/webhook`. Configure the Page object and
`messages` subscription in Meta. Request the Page permissions used by the OAuth flow and
complete App Review / Advanced Access before accepting customers outside the app's roles.

Page tokens are stored only as ciphertext, IV and authentication tag in
`chefox.facebook_page_secrets`. The encryption key must remain outside PostgreSQL and must be
backed up separately in an encrypted secret store. Losing the key makes saved Page tokens
unrecoverable. Never print tokens, include them in API responses, place them in frontend
storage, or commit secrets to Git.

The shared n8n workflow is a manual import at this stage; automated per-customer workflow
provisioning is not implemented. Import and test it in the private n8n editor before activation.

## Facebook Page tenant ownership

A Facebook Page may be connected to only one Chefox customer account. Migration
`013_facebook_page_global_ownership` adds a global unique index on
`chefox.facebook_pages.page_id`; the webhook router must never choose an arbitrary
tenant when the same Page appears under multiple accounts.

The migration stops rather than deleting or reassigning data if the existing database
already contains duplicate Page ownership. Before retrying, inspect only the Page IDs and
owner counts (do not query or print access tokens):

```sql
SELECT page_id, count(*) AS owner_count
FROM chefox.facebook_pages
GROUP BY page_id
HAVING count(*) > 1;
```

Resolve each duplicate with the actual business owner and a verified backup before
removing any redundant Page record. Do not merge, copy or expose encrypted token rows
between tenants. The OAuth callback skips Pages already owned by another Chefox account.

## Databases created from an earlier draft schema

An earlier draft of the schema included `chefox.facebook_page_secrets.access_token` as plaintext. Migration 014 deliberately fails closed if that legacy column exists; the API will not start against that schema and will not silently use or expose those tokens.

Inspect only the table definition and row count. Never select, print, export or copy token values:

```sql
SELECT column_name
FROM information_schema.columns
WHERE table_schema='chefox' AND table_name='facebook_page_secrets';
SELECT count(*) FROM chefox.facebook_page_secrets;
```

If the legacy table exists, take a protected database backup first. Revoke the affected Page tokens in Meta. Then, after confirming the table is the old plaintext token table and not the current encrypted vault, drop only that table:

```sql
DROP TABLE chefox.facebook_page_secrets;
```

Restart the API. Migration 014 will create the correct AES-256-GCM encrypted vault. Customers must reconnect their Pages to issue fresh Page tokens. Never copy old plaintext tokens into the new vault, logs, chat, tickets or unencrypted backups. If the table definition is not clearly the legacy version, stop and review the schema before taking action.

## Current launch limitations

- New customer signup requires a single-use, 24-hour email verification link. The API now rejects new signup requests with HTTP 503 until both `RESEND_API_KEY` and `EMAIL_FROM` are configured. If the email provider rejects verification delivery, the API also removes the unverified account so customers are not left with accounts they cannot activate. Password recovery uses single-use, 30-minute tokens and invalidates existing sessions. Configure a verified Resend sender before opening public signup.
- Per-customer n8n workflow provisioning is manual; the shared tenant workflow must be imported,
  configured with the private internal secret and Gemini credentials, tested, and activated.
- Subscription requests record manual bKash/Nagad payments for administrator review; this is
  not automatic recurring billing.
- This document does not authorize replacing an existing local n8n SQLite configuration or
  its Docker volume. Preserve the operator's current Compose file, n8n data volume, and backups.
