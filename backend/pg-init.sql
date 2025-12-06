CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  price NUMERIC
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  customer_id INT REFERENCES customers(id),
  product_id INT REFERENCES products(id),
  qty INT,
  source TEXT DEFAULT 'sql'
);

CREATE TABLE IF NOT EXISTS employees (
  id SERIAL PRIMARY KEY,
  name TEXT,
  role TEXT
);

CREATE TABLE IF NOT EXISTS suppliers (
  id SERIAL PRIMARY KEY,
  name TEXT,
  contact TEXT
);

-- seed SQL minimal
INSERT INTO customers (name,email) VALUES
  ('Alice','alice@example.com'),
  ('Bob','bob@example.com')
ON CONFLICT DO NOTHING;

INSERT INTO products (name,price) VALUES
  ('Widget',9.99),
  ('Gadget',19.5)
ON CONFLICT DO NOTHING;

INSERT INTO orders (customer_id,product_id,qty,source) VALUES
  (1,1,2,'sql'),
  (2,2,1,'sql')
ON CONFLICT DO NOTHING;
