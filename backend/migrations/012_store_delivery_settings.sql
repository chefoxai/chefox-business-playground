CREATE TABLE IF NOT EXISTS chefox.store_settings (
  user_id uuid PRIMARY KEY REFERENCES chefox.users(id) ON DELETE CASCADE,
  delivery_fee_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (delivery_fee_bdt >= 0),
  free_delivery_threshold_bdt numeric(12,2) CHECK (free_delivery_threshold_bdt IS NULL OR free_delivery_threshold_bdt > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
