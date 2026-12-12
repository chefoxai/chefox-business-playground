-- Encrypted Page tokens for customer-authorized Meta integrations.
CREATE TABLE IF NOT EXISTS chefox.facebook_page_secrets (
  page_id uuid PRIMARY KEY REFERENCES chefox.facebook_pages(id) ON DELETE CASCADE,
  access_token_ciphertext text NOT NULL,
  access_token_iv text NOT NULL,
  access_token_auth_tag text NOT NULL,
  key_version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE chefox.facebook_pages
  ADD COLUMN IF NOT EXISTS webhook_subscribed boolean NOT NULL DEFAULT false;
