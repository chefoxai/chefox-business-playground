ALTER TABLE chefox.subscriptions
  ADD COLUMN IF NOT EXISTS current_period_start timestamptz,
  ADD COLUMN IF NOT EXISTS current_period_end timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES chefox.users(id) ON DELETE SET NULL;

UPDATE chefox.subscriptions
SET current_period_start = COALESCE(reviewed_at,created_at),
    current_period_end = COALESCE(reviewed_at,created_at) +
      CASE WHEN billing_cycle='yearly' THEN interval '1 year' ELSE interval '1 month' END
WHERE status='active' AND current_period_end IS NULL;

CREATE INDEX IF NOT EXISTS chefox_subscriptions_active_period_idx
  ON chefox.subscriptions(user_id,current_period_end)
  WHERE status='active';

ALTER TABLE chefox.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE chefox.subscriptions
  ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('pending_review','active','rejected','expired'));
