-- Preserve minimal, anonymised payment ledger entries when a customer account is erased.
ALTER TABLE chefox.subscriptions
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE chefox.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_user_id_fkey;

ALTER TABLE chefox.subscriptions
  ADD CONSTRAINT subscriptions_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES chefox.users(id) ON DELETE SET NULL;
