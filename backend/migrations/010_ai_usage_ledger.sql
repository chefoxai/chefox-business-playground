-- Minimal usage ledger survives Page disconnects so reconnecting cannot reset monthly quotas.
-- It stores no message text or sender identifier.
CREATE TABLE IF NOT EXISTS chefox.ai_usage_events (
  message_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  counted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chefox_ai_usage_events_user_counted_idx
  ON chefox.ai_usage_events(user_id,counted_at DESC);
