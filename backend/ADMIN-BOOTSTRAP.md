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

1. Create the intended administrator account through the normal signup page.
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

## Facebook Page credentials: not enabled yet

The initial schema deliberately does not create a plaintext Facebook access-token column or
table. Facebook OAuth is not implemented in this backend yet. Do not store Page tokens in
workflow fields, logs, ordinary text columns, or frontend storage. Before enabling Meta OAuth,
implement state/CSRF validation, least-privilege Meta permissions, encrypted token storage
using a key kept outside PostgreSQL, token rotation/revocation handling, per-user ownership
checks, and tests proving secrets never appear in API responses or logs.

## Databases created from an earlier draft schema

An earlier draft of the initial schema included `chefox.facebook_page_secrets` with a plaintext
`access_token` column. Removing that table definition from the current initial migration does
not automatically remove the table from a database where the older draft was already applied.
The migration runner intentionally does not drop existing tables or rows.

Before using a database that may have run that earlier draft, inspect only whether the legacy
table exists and how many rows it contains; never print or export token values. If it is empty,
it can be removed in a separately reviewed migration. If it contains rows, stop the rollout and
plan a controlled encryption-and-rotation procedure before removing the old storage. Do not
copy token values into logs, chat, tickets, or unencrypted backups.

## Current launch limitations

- Signup does not yet verify email addresses.
- Password reset email delivery is not implemented.
- Facebook OAuth and per-customer n8n workflow provisioning are not implemented.
- Subscription requests record manual bKash/Nagad payments for administrator review; this is
  not automatic recurring billing.
- This document does not authorize replacing an existing local n8n SQLite configuration or
  its Docker volume. Preserve the operator's current Compose file, n8n data volume, and backups.
