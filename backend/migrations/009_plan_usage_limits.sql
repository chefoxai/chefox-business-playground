ALTER TABLE chefox.plans
  ADD COLUMN IF NOT EXISTS max_pages integer NOT NULL DEFAULT 1 CHECK (max_pages > 0),
  ADD COLUMN IF NOT EXISTS max_products integer NOT NULL DEFAULT 100 CHECK (max_products > 0),
  ADD COLUMN IF NOT EXISTS monthly_ai_messages integer NOT NULL DEFAULT 1000 CHECK (monthly_ai_messages > 0);

UPDATE chefox.plans
SET max_pages = CASE slug WHEN 'starter' THEN 1 WHEN 'growth' THEN 3 WHEN 'scale' THEN 10 ELSE max_pages END,
    max_products = CASE slug WHEN 'starter' THEN 100 WHEN 'growth' THEN 1000 WHEN 'scale' THEN 10000 ELSE max_products END,
    monthly_ai_messages = CASE slug WHEN 'starter' THEN 1000 WHEN 'growth' THEN 5000 WHEN 'scale' THEN 20000 ELSE monthly_ai_messages END;
