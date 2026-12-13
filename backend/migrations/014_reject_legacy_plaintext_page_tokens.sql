-- The legacy table stored Page access tokens as plaintext. Never migrate those
-- values into the new vault automatically: they must be re-authorized through
-- Meta OAuth so that only encrypted, newly issued tokens are stored.
--
-- A legacy table with zero rows is safe to remove automatically. If it contains
-- any token rows, stop and require explicit token revocation/re-authorization.
DO $$
DECLARE
  legacy_rows bigint;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'chefox'
      AND table_name = 'facebook_page_secrets'
      AND column_name = 'access_token'
  ) THEN
    EXECUTE 'SELECT count(*) FROM chefox.facebook_page_secrets'
      INTO legacy_rows;

    IF legacy_rows > 0 THEN
      RAISE EXCEPTION
        'Legacy plaintext Facebook access_token table contains % row(s). Revoke affected Page tokens in Meta and re-authorize Pages through Chefox OAuth before removing the legacy table.',
        legacy_rows;
    END IF;

    -- Deliberately no CASCADE: unexpected dependencies must fail safely.
    DROP TABLE chefox.facebook_page_secrets;
    RAISE NOTICE 'Removed empty legacy plaintext Facebook token table.';
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS chefox.facebook_page_secrets (
  page_id uuid PRIMARY KEY REFERENCES chefox.facebook_pages(id) ON DELETE CASCADE,
  access_token_ciphertext text NOT NULL,
  access_token_iv text NOT NULL,
  access_token_auth_tag text NOT NULL,
  key_version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
