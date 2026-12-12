-- Idempotency ledger prevents Meta webhook retries from creating duplicate replies/orders.
CREATE TABLE IF NOT EXISTS chefox.facebook_message_events (
  message_id text PRIMARY KEY,
  page_record_id uuid NOT NULL REFERENCES chefox.facebook_pages(id) ON DELETE CASCADE,
  sender_id text NOT NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','forwarded','failed','pending')),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX IF NOT EXISTS chefox_facebook_message_events_page_received_idx
  ON chefox.facebook_message_events(page_record_id,received_at DESC);
