-- Per-customer, per-Page Messenger conversation state for multi-turn order collection.
CREATE TABLE IF NOT EXISTS chefox.messenger_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  page_record_id uuid NOT NULL REFERENCES chefox.facebook_pages(id) ON DELETE CASCADE,
  sender_id text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(page_record_id,sender_id)
);
CREATE INDEX IF NOT EXISTS chefox_messenger_conversations_user_updated_idx
  ON chefox.messenger_conversations(user_id,updated_at DESC);
