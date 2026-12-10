CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS chefox;

CREATE TABLE IF NOT EXISTS chefox.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  username text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (username ~ '^[a-z0-9_]{3,24}$')
);

CREATE TABLE IF NOT EXISTS chefox.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  monthly_price_bdt integer NOT NULL CHECK (monthly_price_bdt > 0),
  yearly_price_bdt integer NOT NULL CHECK (yearly_price_bdt > 0),
  features text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true
);

INSERT INTO chefox.plans (slug,name,description,monthly_price_bdt,yearly_price_bdt,features)
VALUES
('starter','Starter','Everything you need to start automating.',499,4790,ARRAY['1 Facebook Page','AI Messenger automation','Basic product management','Basic order management','Limited monthly AI usage']),
('growth','Business','Full automation for growing businesses.',999,9590,ARRAY['Up to 3 Facebook Pages','Advanced AI Messenger automation','AI order automation','Product & inventory management','Facebook post automation','Customer management','Business analytics']),
('scale','Premium','Maximum power for serious sellers.',1999,19190,ARRAY['Up to 10 Facebook Pages','All Business plan features','Advanced automation','Advanced analytics','Courier integration','Priority support','Higher AI usage limits'])
ON CONFLICT (slug) DO UPDATE SET
 name=EXCLUDED.name, description=EXCLUDED.description,
 monthly_price_bdt=EXCLUDED.monthly_price_bdt, yearly_price_bdt=EXCLUDED.yearly_price_bdt,
 features=EXCLUDED.features;

CREATE TABLE IF NOT EXISTS chefox.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES chefox.plans(id),
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly','yearly')),
  amount_bdt integer NOT NULL CHECK (amount_bdt > 0),
  payment_method text NOT NULL CHECK (payment_method IN ('bkash','nagad')),
  sender_number text NOT NULL,
  transaction_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','active','rejected')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  UNIQUE(payment_method, transaction_id)
);
CREATE INDEX IF NOT EXISTS chefox_subscriptions_user_created_idx ON chefox.subscriptions(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS chefox.facebook_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  page_id text NOT NULL,
  page_name text NOT NULL,
  page_url text,
  status text NOT NULL DEFAULT 'connected' CHECK (status IN ('connected','automation_active','paused')),
  connected_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,page_id)
);
CREATE INDEX IF NOT EXISTS chefox_facebook_pages_user_idx ON chefox.facebook_pages(user_id,connected_at DESC);

CREATE TABLE IF NOT EXISTS chefox.facebook_page_secrets (
  page_id uuid PRIMARY KEY REFERENCES chefox.facebook_pages(id) ON DELETE CASCADE,
  access_token text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chefox.facebook_oauth_states (
  state text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
