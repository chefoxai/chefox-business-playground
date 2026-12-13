ALTER TABLE chefox.users
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
ALTER TABLE chefox.users
  ADD COLUMN IF NOT EXISTS terms_version text;
