ALTER TABLE chefox.orders
  ADD COLUMN IF NOT EXISTS source_message_id text;

CREATE UNIQUE INDEX IF NOT EXISTS chefox_orders_source_message_id_unique
  ON chefox.orders(source_message_id)
  WHERE source_message_id IS NOT NULL;
