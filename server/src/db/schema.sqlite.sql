PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_user_id INTEGER,
  name TEXT NOT NULL,
  logo_url TEXT DEFAULT '',
  address TEXT DEFAULT '',
  manufacturer_details TEXT DEFAULT '',
  marketing_company_details TEXT DEFAULT '',
  licence_number TEXT DEFAULT '',
  registration_number TEXT DEFAULT '',
  gazette_notification_number TEXT DEFAULT '',
  gazette_date TEXT DEFAULT '',
  state_registration_number TEXT DEFAULT '',
  cin_number TEXT DEFAULT '',
  customer_care_phone TEXT DEFAULT '',
  customer_care_email TEXT DEFAULT '',
  website_url TEXT DEFAULT '',
  qr_prefix TEXT NOT NULL DEFAULT 'SAMF-143',
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (owner_user_id) REFERENCES admin_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL,
  public_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  image_url TEXT DEFAULT '',
  category TEXT NOT NULL,
  technical_name TEXT DEFAULT '',
  packing_size TEXT DEFAULT '',
  description TEXT DEFAULT '',
  specifications_text TEXT DEFAULT '',
  manufacturing_date TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  manufactured_by TEXT DEFAULT '',
  manufacturer_address TEXT DEFAULT '',
  marketed_by TEXT DEFAULT '',
  marketing_address TEXT DEFAULT '',
  licence_number TEXT DEFAULT '',
  registration_number TEXT DEFAULT '',
  gazette_notification_number TEXT DEFAULT '',
  gazette_date TEXT DEFAULT '',
  state_registration_number TEXT DEFAULT '',
  cin_number TEXT DEFAULT '',
  customer_care_phone TEXT DEFAULT '',
  customer_care_email TEXT DEFAULT '',
  website_url TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS product_compositions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  ingredient_name TEXT NOT NULL,
  percentage TEXT NOT NULL DEFAULT '',
  measurement_unit TEXT NOT NULL DEFAULT '%',
  additional_details TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS product_specifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  spec_name TEXT NOT NULL,
  spec_value TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS crop_recommendations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  crop_name TEXT NOT NULL,
  recommended_dosage TEXT DEFAULT '',
  application_method TEXT DEFAULT '',
  number_of_applications TEXT DEFAULT '',
  application_timing TEXT DEFAULT '',
  water_quantity TEXT DEFAULT '',
  additional_instructions TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS safety_information (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL UNIQUE,
  directions_of_use TEXT DEFAULT '',
  standard_instructions TEXT DEFAULT '',
  precautions TEXT DEFAULT '',
  antidote_first_aid TEXT DEFAULT '',
  storage_instructions TEXT DEFAULT '',
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS qr_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL UNIQUE,
  qr_code_id TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  total_scans INTEGER NOT NULL DEFAULT 0,
  last_scanned_at TEXT,
  regenerated_count INTEGER NOT NULL DEFAULT 0,
  last_regenerated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS scan_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  qr_code_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  scanned_at TEXT NOT NULL DEFAULT (datetime('now')),
  visitor_hash TEXT NOT NULL,
  device_type TEXT DEFAULT 'Unknown',
  os_name TEXT DEFAULT 'Unknown',
  browser_name TEXT DEFAULT 'Unknown',
  approx_location TEXT DEFAULT 'Not Available',
  FOREIGN KEY (qr_code_id) REFERENCES qr_codes(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_products_company_id ON products(company_id);
CREATE INDEX IF NOT EXISTS idx_products_public_id ON products(public_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_qr_codes_qr_code_id ON qr_codes(qr_code_id);
CREATE INDEX IF NOT EXISTS idx_scan_records_product_id ON scan_records(product_id);
CREATE INDEX IF NOT EXISTS idx_scan_records_scanned_at ON scan_records(scanned_at);
CREATE INDEX IF NOT EXISTS idx_scan_records_dedup ON scan_records(product_id, visitor_hash, scanned_at);
