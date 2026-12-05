CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_username text;
  normalized_username text;
BEGIN
  requested_username := COALESCE(
    NULLIF(lower(trim(NEW.raw_user_meta_data ->> 'username')), ''),
    lower(split_part(NEW.email, '@', 1))
  );
  normalized_username := substr(regexp_replace(requested_username, '[^a-z0-9_]', '', 'g'), 1, 24);
  IF length(normalized_username) < 3 THEN
    normalized_username := 'user_' || substr(replace(NEW.id::text, '-', ''), 1        , 8);
  END IF;
  INSERT INTO public.profiles (id, full_name, username, email)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), 'Chefox Customer'),
    normalized_username,
    lower(NEW.email)
  );
  INSERT INTO public.user_roles (user_id, role)
  VALUES (
    NEW.id,
    CASE WHEN EXISTS (SELECT 1 FROM public.admin_emails WHERE email = lower(NEW.email))
      THEN 'admin'::public.app_role ELSE 'user'::public.app_role END
  );
  RETURN NEW;
END;
$$;