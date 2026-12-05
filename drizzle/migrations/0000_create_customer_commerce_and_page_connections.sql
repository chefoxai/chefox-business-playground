CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  username text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT username_format CHECK (username ~ '^[a-z0-9_]{3,24}$')
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.admin_emails (
  email text PRIMARY KEY
);
GRANT ALL ON public.admin_emails TO service_role;
ALTER TABLE public.admin_emails ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Customers and admins can read profiles"
ON public.profiles FOR SELECT TO authenticated
USING (id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Customers can update their own profile"
ON public.profiles FOR UPDATE TO authenticated
USING (id = (select auth.uid()))
WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users can read their own roles and admins can read all roles"
ON public.user_roles FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, username, email)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), 'Chefox Customer'),
    COALESCE(
      NULLIF(lower(trim(NEW.raw_user_meta_data ->> 'username')), ''),
      lower(split_part(NEW.email, '@', 1)) || '_' || substr(replace(NEW.id::text, '-', ''), 1, 6)
    ),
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
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  monthly_price_bdt integer NOT NULL CHECK (monthly_price_bdt > 0),
  yearly_price_bdt integer NOT NULL CHECK (yearly_price_bdt > 0),
  features text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.plans TO anon, authenticated;
GRANT ALL ON public.plans TO service_role;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view active packages"
ON public.plans FOR SELECT TO anon, authenticated
USING (active = true);
INSERT INTO public.plans (slug, name, description, monthly_price_bdt, yearly_price_bdt, features) VALUES
('starter', 'Starter', 'A smarter start for growing stores.', 2900, 27840, ARRAY['1 Facebook Page', '500 AI conversations / month', 'Order & inventory management', 'Essential business analytics']),
('growth', 'Growth', 'More automation. More possibilities.', 7900, 75840, ARRAY['Everything in Starter', '3,000 AI conversations / month', 'Facebook comment workflows', 'Profit & customer insights', 'Priority support']),
('scale', 'Scale', 'For businesses ready for what’s next.', 14900, 143040, ARRAY['Everything in Growth', '10,000 AI conversations / month', 'Advanced monthly reports', 'Multi-channel preparation', 'Dedicated onboarding']);

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id uuid NOT NULL REFERENCES public.plans(id),
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount_bdt integer NOT NULL CHECK (amount_bdt > 0),
  payment_method text NOT NULL CHECK (payment_method IN ('bkash', 'nagad')),
  sender_number text NOT NULL,
  transaction_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'active', 'rejected')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE INDEX subscriptions_user_created_idx ON public.subscriptions (user_id, created_at DESC);
CREATE POLICY "Customers and admins can read purchases"
ON public.subscriptions FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Customers can submit their own purchases"
ON public.subscriptions FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()) AND status = 'pending_review');
CREATE POLICY "Only admins can review purchases"
ON public.subscriptions FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.set_subscription_amount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE selected_plan public.plans%ROWTYPE;
BEGIN
  SELECT * INTO selected_plan FROM public.plans WHERE id = NEW.plan_id AND active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Package not available'; END IF;
  NEW.amount_bdt := CASE WHEN NEW.billing_cycle = 'yearly'
    THEN selected_plan.yearly_price_bdt ELSE selected_plan.monthly_price_bdt END;
  IF TG_OP = 'INSERT' THEN NEW.status := 'pending_review'; NEW.reviewed_at := NULL; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER set_subscription_amount_before_write
BEFORE INSERT OR UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.set_subscription_amount();

CREATE TABLE public.facebook_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  page_id text NOT NULL,
  page_name text NOT NULL,
  page_url text,
  status text NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'automation_active', 'paused')),
  connected_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, page_id)
);
GRANT SELECT, UPDATE ON public.facebook_pages TO authenticated;
GRANT ALL ON public.facebook_pages TO service_role;
ALTER TABLE public.facebook_pages ENABLE ROW LEVEL SECURITY;
CREATE INDEX facebook_pages_user_idx ON public.facebook_pages (user_id, connected_at DESC);
CREATE POLICY "Customers and admins can read page connections"
ON public.facebook_pages FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Only admins can manage automation"
ON public.facebook_pages FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.facebook_page_secrets (
  page_id uuid PRIMARY KEY REFERENCES public.facebook_pages(id) ON DELETE CASCADE,
  access_token text NOT NULL
);
GRANT ALL ON public.facebook_page_secrets TO service_role;
ALTER TABLE public.facebook_page_secrets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.facebook_oauth_states (
  state text PRIMARY KEY,
  user_id uuid NOT NULL,
  expires_at timestamptz NOT NULL
);
GRANT ALL ON public.facebook_oauth_states TO service_role;
ALTER TABLE public.facebook_oauth_states ENABLE ROW LEVEL SECURITY;