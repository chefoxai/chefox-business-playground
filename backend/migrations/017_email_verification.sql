-- Existing accounts predate mandatory verification and remain trusted.
ALTER TABLE chefox.users
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

UPDATE chefox.users
SET email_verified_at = created_at
WHERE email_verified_at IS NULL;

CREATE TABLE IF NOT EXISTS chefox.email_verification_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chefox_email_verification_tokens_user_created_idx
  ON chefox.email_verification_tokens(user_id,created_at DESC);
