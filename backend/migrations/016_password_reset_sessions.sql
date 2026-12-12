-- Password recovery tokens are single-use, short-lived and stored only as hashes.
ALTER TABLE chefox.users
  ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS chefox.password_reset_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chefox_password_reset_tokens_user_created_idx
  ON chefox.password_reset_tokens(user_id,created_at DESC);
