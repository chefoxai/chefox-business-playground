DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema='chefox'
      AND table_name='facebook_page_secrets'
      AND column_name='access_token'
  ) THEN
    RAISE EXCEPTION 'Legacy plaintext Facebook access_token table detected. Revoke the affected Page tokens in Meta, take a protected backup, drop only the legacy chefox.facebook_page_secrets table, then restart the API to create the encrypted vault.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS chefox.facebook_page_secrets (
  page_id uuid PRIMARY KEY REFERENCES chefox.facebook_pages(id) ON DELETE CASCADE,
  access_token_ciphertext text NOT NULL,
  access_token_iv text NOT NULL,
  access_token_auth_tag text NOT NULL,
  key_version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
