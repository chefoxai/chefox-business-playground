-- Track the Meta identity used for Facebook Login and signed data-deletion requests.
CREATE TABLE IF NOT EXISTS chefox.facebook_identities (
  facebook_user_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chefox_facebook_identities_user_idx
  ON chefox.facebook_identities(user_id);

CREATE TABLE IF NOT EXISTS chefox.facebook_data_deletion_requests (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES chefox.users(id) ON DELETE SET NULL,
  facebook_user_id text NOT NULL,
  confirmation_code_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','rejected')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS chefox_facebook_data_deletion_status_idx
  ON chefox.facebook_data_deletion_requests(status,requested_at DESC);
