-- A Facebook Page must belong to exactly one Chefox tenant.
-- Fail safely if an older database already contains ambiguous ownership rows.
DO $$
BEGIN
  IF EXISTS (
    SELECT page_id
    FROM chefox.facebook_pages
    GROUP BY page_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate Facebook Page ownership exists; resolve it before applying migration 013_facebook_page_global_ownership';
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS chefox_facebook_pages_global_page_id_unique
  ON chefox.facebook_pages(page_id);
