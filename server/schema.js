// Database schema in third normal form (3NF).
//
//  * every column depends only on its table's key (no repeating groups, no derived/duplicated data)
//  * people, vehicles, jobs, documents, document lines, payments, stock items, suppliers, purchase bills,
//    purchase lines, expenses, users and permissions each have their own table
//  * fixed value lists (statuses, payment modes, units, categories, accessories, service types) are lookup tables
//
// Two links are deliberately not foreign keys: invoice_parts.item_id and purchase_lines.item_id. The website saves a
// bill/purchase and the stock item as separate requests that can arrive in either order, and an item may be deleted
// while its old bills and purchases must stay in the reports.
export const SCHEMA = `
PRAGMA foreign_keys = ON;

-- ---------- lookup tables ----------
CREATE TABLE IF NOT EXISTS permissions        (perm TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS job_statuses       (name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS payment_modes      (name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS service_types      (name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS accessories        (name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS units              (name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS expense_categories (name TEXT PRIMARY KEY);

-- ---------- users, permissions, sessions ----------
CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  username   TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name       TEXT NOT NULL,
  role       TEXT NOT NULL CHECK (role IN ('super', 'staff')),
  boss_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  active     INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  pw         TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS user_permissions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  perm    TEXT NOT NULL REFERENCES permissions(perm),
  PRIMARY KEY (user_id, perm)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

-- ---------- shop settings ----------
CREATE TABLE IF NOT EXISTS shop_settings (
  id        INTEGER PRIMARY KEY CHECK (id = 1),
  shop_name TEXT NOT NULL,
  tagline   TEXT NOT NULL DEFAULT '',
  address   TEXT NOT NULL DEFAULT '',
  phone     TEXT NOT NULL DEFAULT '',
  email     TEXT NOT NULL DEFAULT '',
  gstin     TEXT NOT NULL DEFAULT '',
  version   INTEGER NOT NULL DEFAULT 2
);
CREATE TABLE IF NOT EXISTS shop_bank (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  account_name TEXT NOT NULL DEFAULT '',
  bank_name    TEXT NOT NULL DEFAULT '',
  branch       TEXT NOT NULL DEFAULT '',
  account_no   TEXT NOT NULL DEFAULT '',
  account_type TEXT NOT NULL DEFAULT '',
  ifsc         TEXT NOT NULL DEFAULT '',
  upi_id       TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS shop_terms (
  position INTEGER PRIMARY KEY,
  text     TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS counters (
  name  TEXT PRIMARY KEY CHECK (name IN ('es', 'jc', 'inv', 'pi', 'sl')),
  value INTEGER NOT NULL
);

-- ---------- customers, vehicles, jobs ----------
CREATE TABLE IF NOT EXISTS customers (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  title   TEXT NOT NULL DEFAULT '',
  name    TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  pincode TEXT NOT NULL DEFAULT '',
  state   TEXT NOT NULL DEFAULT '',
  phone   TEXT NOT NULL DEFAULT '',
  email   TEXT NOT NULL DEFAULT '',
  gstin   TEXT NOT NULL DEFAULT ''
);
-- a customer is identified by phone number (or by name when there is no phone number)
CREATE UNIQUE INDEX IF NOT EXISTS customers_identity ON customers (phone, IIF(phone = '', lower(name), ''));

CREATE TABLE IF NOT EXISTS vehicles (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  reg_no      TEXT NOT NULL DEFAULT '',
  chassis_no  TEXT NOT NULL DEFAULT '',
  make_model  TEXT NOT NULL DEFAULT '',
  year        TEXT NOT NULL DEFAULT '',
  colour      TEXT NOT NULL DEFAULT '',
  UNIQUE (customer_id, reg_no)
);

CREATE TABLE IF NOT EXISTS jobs (
  id           TEXT PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES customers(id),
  vehicle_id   INTEGER NOT NULL REFERENCES vehicles(id),
  status       TEXT NOT NULL REFERENCES job_statuses(name),
  service_type TEXT REFERENCES service_types(name),
  km           TEXT NOT NULL DEFAULT '',
  insurance    TEXT NOT NULL DEFAULT '',
  billed_by    TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_customer ON jobs (customer_id);
CREATE INDEX IF NOT EXISTS jobs_vehicle  ON jobs (vehicle_id);
CREATE INDEX IF NOT EXISTS jobs_created  ON jobs (created_at);

-- ---------- inventory slip (work order) ----------
CREATE TABLE IF NOT EXISTS job_slips (
  job_id  TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  slip_no TEXT NOT NULL DEFAULT '',
  in_date TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS slip_accessories (
  job_id    TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  accessory TEXT NOT NULL REFERENCES accessories(name),
  PRIMARY KEY (job_id, accessory)
);
CREATE TABLE IF NOT EXISTS slip_complaints (
  job_id  TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  text    TEXT NOT NULL,
  PRIMARY KEY (job_id, line_no)
);
CREATE TABLE IF NOT EXISTS slip_parts (
  job_id      TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  line_no     INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  amount      REAL,
  PRIMARY KEY (job_id, line_no)
);
CREATE TABLE IF NOT EXISTS slip_labour (
  job_id      TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  line_no     INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  amount      REAL,
  PRIMARY KEY (job_id, line_no)
);

-- ---------- estimate ----------
CREATE TABLE IF NOT EXISTS estimates (
  job_id        TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  estimate_no   TEXT NOT NULL DEFAULT '',
  estimate_date TEXT NOT NULL DEFAULT '',
  tax_pct       REAL NOT NULL DEFAULT 0,
  note          TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS estimate_items (
  job_id  TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  name    TEXT NOT NULL DEFAULT '',
  qty     REAL,
  price   REAL,
  rr      REAL,
  tink    REAL,
  paint   REAL,
  PRIMARY KEY (job_id, line_no)
);

-- ---------- job card ----------
CREATE TABLE IF NOT EXISTS job_cards (
  job_id                   TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  card_no                  TEXT NOT NULL DEFAULT '',
  card_date                TEXT NOT NULL DEFAULT '',
  technician               TEXT NOT NULL DEFAULT '',
  remark                   TEXT NOT NULL DEFAULT '',
  promise_date             TEXT NOT NULL DEFAULT '',
  process_service          TEXT NOT NULL DEFAULT '',
  process_road_test        TEXT NOT NULL DEFAULT '',
  process_washing          TEXT NOT NULL DEFAULT '',
  process_final_inspection TEXT NOT NULL DEFAULT ''
);

-- ---------- invoice (also used for the pre-invoice) ----------
CREATE TABLE IF NOT EXISTS invoices (
  job_id          TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  invoice_no      TEXT NOT NULL DEFAULT '',
  pre_invoice_no  TEXT NOT NULL DEFAULT '',
  invoice_date    TEXT NOT NULL DEFAULT '',
  tax_pct         REAL NOT NULL DEFAULT 0,
  gst_inclusive   INTEGER NOT NULL DEFAULT 0 CHECK (gst_inclusive IN (0, 1)),
  is_insurance    INTEGER NOT NULL DEFAULT 0 CHECK (is_insurance IN (0, 1)),
  discount_parts  REAL,
  discount_labour REAL,
  remarks         TEXT NOT NULL DEFAULT '',
  insurance_name  TEXT NOT NULL DEFAULT '',
  ins             TEXT NOT NULL DEFAULT '',
  ins_email       TEXT NOT NULL DEFAULT '',
  pan             TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS invoice_parts (
  job_id      TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  line_no     INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  hsn         TEXT NOT NULL DEFAULT '',
  qty         REAL,
  rate        REAL,
  item_id     TEXT,
  PRIMARY KEY (job_id, line_no)
);
CREATE TABLE IF NOT EXISTS invoice_labour (
  job_id      TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  line_no     INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  hsn         TEXT NOT NULL DEFAULT '',
  amount      REAL,
  PRIMARY KEY (job_id, line_no)
);
CREATE TABLE IF NOT EXISTS payments (
  id        TEXT PRIMARY KEY,
  job_id    TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  paid_on   TEXT NOT NULL DEFAULT '',
  mode      TEXT NOT NULL REFERENCES payment_modes(name),
  amount    REAL NOT NULL,
  reference TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS payments_job ON payments (job_id);

-- ---------- stock: items, suppliers, purchase bills ----------
CREATE TABLE IF NOT EXISTS items (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL DEFAULT '',
  name          TEXT NOT NULL,
  part_no       TEXT NOT NULL DEFAULT '',
  hsn           TEXT NOT NULL DEFAULT '',
  unit          TEXT REFERENCES units(name),
  buy_price     REAL,
  sell_price    REAL,
  min_stock     REAL,
  opening_stock REAL
);
CREATE INDEX IF NOT EXISTS items_code ON items (code);

CREATE TABLE IF NOT EXISTS suppliers (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE
);
CREATE TABLE IF NOT EXISTS purchase_bills (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
  bill_no     TEXT NOT NULL DEFAULT '',
  bill_date   TEXT NOT NULL,
  UNIQUE (supplier_id, bill_no, bill_date)
);
CREATE INDEX IF NOT EXISTS purchase_bills_date ON purchase_bills (bill_date);
CREATE TABLE IF NOT EXISTS purchase_lines (
  id                TEXT PRIMARY KEY,
  bill_id           INTEGER NOT NULL REFERENCES purchase_bills(id) ON DELETE CASCADE,
  item_id           TEXT NOT NULL,
  qty               REAL,
  rate              REAL,
  gst_pct           REAL NOT NULL DEFAULT 18,
  rate_includes_gst INTEGER NOT NULL DEFAULT 1 CHECK (rate_includes_gst IN (0, 1))
);
CREATE INDEX IF NOT EXISTS purchase_lines_item ON purchase_lines (item_id);

-- ---------- expenses ----------
CREATE TABLE IF NOT EXISTS expenses (
  id         TEXT PRIMARY KEY,
  spent_on   TEXT NOT NULL,
  category   TEXT NOT NULL REFERENCES expense_categories(name),
  note       TEXT NOT NULL DEFAULT '',
  amount     REAL NOT NULL,
  mode       TEXT REFERENCES payment_modes(name),
  entered_by TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS expenses_date ON expenses (spent_on);

-- ---------- website enquiries ----------
CREATE TABLE IF NOT EXISTS enquiries (
  id         TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL,
  vehicle    TEXT NOT NULL DEFAULT '',
  service    TEXT NOT NULL DEFAULT '',
  message    TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Called', 'Closed'))
);
`

export const LOOKUPS = {
  permissions: ['dashboard', 'customers', 'jobs', 'slips', 'estimates', 'jobcards', 'proforma', 'invoices', 'payments', 'inventory', 'expenses', 'enquiries', 'reports', 'settings'],
  job_statuses: ['Open', 'In progress', 'Ready', 'Delivered'],
  payment_modes: ['Cash', 'UPI'],
  service_types: ['PMS', 'BODYSHOP', 'GENERAL SERVICE', 'WATER WASH', 'RUNNING REPAIR (RR)', 'ACCIDENT', 'INSURANCE CLAIM'],
  accessories: ['Jack & Handle', 'Tool Kit', 'Spare Wheel', 'Battery', 'Bulb', 'Stereo and Remote', 'Mats', 'Perfume', 'Idle', 'Wheel Cap', 'Alloy Wheel Cap'],
  units: ['Nos', 'Ltr', 'Set', 'Kg', 'Mtr'],
  expense_categories: ['Shop expense', 'Salary', 'Rent', 'Electricity', 'Water', 'Tools & equipment', 'Consumables (paint, thinner, etc.)', 'Transport', 'Food & tea', 'Other'],
}
