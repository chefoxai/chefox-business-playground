ALTER TABLE chefox.facebook_message_events
  ADD COLUMN IF NOT EXISTS message_text text NOT NULL DEFAULT '';
