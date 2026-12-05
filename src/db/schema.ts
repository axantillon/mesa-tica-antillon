export const schemaVersion = 1;
export const schema = `
PRAGMA user_version = 1;
CREATE TABLE restaurant (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  currency TEXT NOT NULL CHECK (currency = 'CRC'),
  zone TEXT NOT NULL CHECK (zone = 'America/Costa_Rica'),
  pickup_counter TEXT NOT NULL,
  pickup_instructions TEXT NOT NULL,
  customer_note TEXT NOT NULL,
  demo_label TEXT NOT NULL,
  demo_address TEXT NOT NULL
) STRICT;
CREATE TABLE categories (
  id TEXT PRIMARY KEY, position INTEGER NOT NULL UNIQUE, name TEXT NOT NULL
) STRICT;
CREATE TABLE dishes (
  id TEXT PRIMARY KEY, category_id TEXT NOT NULL REFERENCES categories(id),
  position INTEGER NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL,
  unit_crc INTEGER NOT NULL CHECK (unit_crc BETWEEN 0 AND 9007199254740991),
  available INTEGER NOT NULL CHECK (available IN (0, 1)), UNIQUE (category_id, position)
) STRICT;
CREATE TABLE weekly_hours (
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_minute INTEGER NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
  end_minute INTEGER NOT NULL CHECK (end_minute > start_minute AND end_minute <= 1440),
  PRIMARY KEY (weekday, start_minute)
) STRICT;
CREATE TABLE employees (
  id TEXT PRIMARY KEY, login TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  password_verifier TEXT NOT NULL
) STRICT;
CREATE TABLE staff_sessions (
  digest TEXT PRIMARY KEY, public_id TEXT NOT NULL UNIQUE,
  employee_id TEXT NOT NULL REFERENCES employees(id), expires_at TEXT NOT NULL
) STRICT;
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  pickup_number TEXT NOT NULL UNIQUE,
  submitted_at TEXT NOT NULL,
  total_crc INTEGER NOT NULL CHECK (total_crc BETWEEN 0 AND 9007199254740991),
  tracking_token TEXT NOT NULL UNIQUE CHECK (length(tracking_token) = 43),
  status TEXT NOT NULL CHECK (status IN ('Received','Preparing','Ready','Collected','Cancelled')),
  revision INTEGER NOT NULL CHECK (revision >= 0),
  CHECK ((revision = 0) = (status = 'Received'))
) STRICT;
CREATE TRIGGER orders_fixed_terms BEFORE UPDATE OF id, pickup_number, submitted_at, total_crc, tracking_token ON orders
BEGIN SELECT RAISE(ABORT, 'Accepted terms are immutable'); END;
CREATE TABLE order_lines (
  order_id INTEGER NOT NULL REFERENCES orders(id), position INTEGER NOT NULL,
  dish_id TEXT NOT NULL, name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 9007199254740991),
  unit_crc INTEGER NOT NULL CHECK (unit_crc BETWEEN 0 AND 9007199254740991),
  subtotal_crc INTEGER NOT NULL CHECK (subtotal_crc BETWEEN 0 AND 9007199254740991 AND subtotal_crc = quantity * unit_crc),
  PRIMARY KEY (order_id, position), UNIQUE (order_id, dish_id)
) STRICT;
CREATE TRIGGER order_lines_no_edit BEFORE UPDATE ON order_lines
BEGIN SELECT RAISE(ABORT, 'Accepted lines are immutable'); END;
CREATE TRIGGER order_lines_no_delete BEFORE DELETE ON order_lines
BEGIN SELECT RAISE(ABORT, 'Accepted lines are immutable'); END;
CREATE TABLE order_events (
  order_id INTEGER NOT NULL REFERENCES orders(id), revision INTEGER NOT NULL,
  previous_status TEXT CHECK (previous_status IN ('Received','Preparing','Ready')),
  status TEXT NOT NULL CHECK (status IN ('Received','Preparing','Ready','Collected','Cancelled')),
  occurred_at TEXT NOT NULL, source TEXT NOT NULL CHECK (source IN ('checkout','employee')),
  employee_id TEXT REFERENCES employees(id), reason TEXT,
  PRIMARY KEY (order_id, revision),
  CHECK ((revision = 0 AND previous_status IS NULL AND status = 'Received' AND source = 'checkout' AND employee_id IS NULL)
    OR (revision > 0 AND previous_status IS NOT NULL AND status <> 'Received' AND source = 'employee' AND employee_id IS NOT NULL)),
  CHECK ((status = 'Cancelled' AND reason IS NOT NULL AND length(trim(reason)) > 0)
    OR (status <> 'Cancelled' AND reason IS NULL))
) STRICT;
CREATE TABLE checkout_decisions (
  digest TEXT PRIMARY KEY, canonical TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('accepted','rejected')),
  decided_at TEXT NOT NULL, corrections TEXT, order_id INTEGER UNIQUE REFERENCES orders(id),
  CHECK ((outcome = 'accepted' AND order_id IS NOT NULL AND corrections IS NULL)
    OR (outcome = 'rejected' AND order_id IS NULL AND corrections IS NOT NULL))
) STRICT;
`;
