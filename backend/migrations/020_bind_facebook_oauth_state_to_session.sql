-- Bind each one-time Facebook OAuth state to the initiating browser session.
-- Outstanding states from earlier builds are invalidated during this upgrade.
ALTER TABLE chefox.facebook_oauth_states
  ADD COLUMN IF NOT EXISTS session_token_hash text;

DELETE FROM chefox.facebook_oauth_states
WHERE session_token_hash IS NULL;

ALTER TABLE chefox.facebook_oauth_states
  ALTER COLUMN session_token_hash SET NOT NULL;
