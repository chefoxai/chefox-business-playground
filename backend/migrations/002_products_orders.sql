-- Customer-owned product catalog and order records for the Chefox SaaS workspace.
CREATE TABLE IF NOT EXISTS chefox.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  sku text,
  category text NOT NULL DEFAULT 'General',
  description text,
  price numeric(12,2) NOT NULL CHECK (price > 0),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, sku)
);
CREATE INDEX IF NOT EXISTS chefox_products_user_created_idx
  ON chefox.products(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS chefox.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES chefox.users(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  customer_name text NOT NULL CHECK (length(trim(customer_name)) BETWEEN 1 AND 120),
  customer_phone text NOT NULL,
  delivery_address text NOT NULL,
  channel text NOT NULL DEFAULT 'manual' CHECK (channel IN ('manual','messenger','website')),
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Processing','Delivered','Cancelled','Returned')),
  stock_reserved boolean NOT NULL DEFAULT true,
  subtotal numeric(12,2) NOT NULL CHECK (subtotal >= 0),
  delivery_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total numeric(12,2) NOT NULL CHECK (total >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, order_number)
);
CREATE INDEX IF NOT EXISTS chefox_orders_user_created_idx
  ON chefox.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS chefox_orders_user_status_idx
  ON chefox.orders(user_id, status);

CREATE TABLE IF NOT EXISTS chefox.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES chefox.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES chefox.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  sku text,
  unit_price numeric(12,2) NOT NULL CHECK (unit_price > 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0)
);
CREATE INDEX IF NOT EXISTS chefox_order_items_order_idx
  ON chefox.order_items(order_id);
