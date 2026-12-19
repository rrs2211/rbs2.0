-- GENERATED from server/schema.js by `npm run db:schema`. Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  token_version INTEGER DEFAULT 0,
  reset_token_hash TEXT,
  reset_expires_at TEXT,
  last_sign_in_at TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  role TEXT DEFAULT 'client',
  full_name TEXT,
  phone TEXT,
  pan TEXT,
  email TEXT,
  firm_id TEXT DEFAULT 'rb_shah',
  dob TEXT,
  aadhaar TEXT,
  aadhaar_last4 TEXT,
  locality TEXT,
  state_code TEXT,
  pin_code TEXT,
  city TEXT,
  kyc_complete INTEGER DEFAULT 0,
  identity_locked INTEGER DEFAULT 0,
  terms_accepted INTEGER DEFAULT 0,
  terms_accepted_at TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS returns (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  assessment_year TEXT DEFAULT '2026-27',
  itr_form TEXT,
  profile TEXT,
  status TEXT DEFAULT 'in_progress',
  extracted_data TEXT DEFAULT '{}',
  computation TEXT DEFAULT '{}',
  itr_json TEXT DEFAULT '{}',
  old_regime_tax REAL,
  new_regime_tax REAL,
  chosen_regime TEXT,
  refund_amount REAL DEFAULT 0,
  balance_due REAL DEFAULT 0,
  acknowledgement_no TEXT,
  filed_at TEXT,
  filed_by TEXT,
  submitted_at TEXT,
  ais_version INTEGER DEFAULT 1,
  ais_last_imported TEXT,
  computation_locked INTEGER DEFAULT 0,
  std_ded_old REAL,
  std_ded_new REAL,
  total_tds_salary REAL DEFAULT 0,
  total_tds_non_salary REAL DEFAULT 0,
  fee_234f REAL DEFAULT 0,
  int_234b REAL DEFAULT 0,
  family_pension REAL DEFAULT 0,
  perquisites REAL DEFAULT 0,
  profits_in_lieu REAL DEFAULT 0,
  employer_category TEXT DEFAULT 'OTH',
  filing_section TEXT DEFAULT '11',
  has_foreign_income INTEGER DEFAULT 0,
  has_bf_losses INTEGER DEFAULT 0,
  residential_status TEXT DEFAULT 'RES',
  is_director INTEGER DEFAULT 0,
  has_unlisted_shares INTEGER DEFAULT 0,
  amt_applicable INTEGER DEFAULT 0,
  amt_tax REAL DEFAULT 0,
  ltcg_pre_23jul2024 REAL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_returns_user_id ON returns(user_id);
CREATE INDEX IF NOT EXISTS idx_returns_status ON returns(status);
CREATE INDEX IF NOT EXISTS idx_returns_assessment_year ON returns(assessment_year);
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  step TEXT,
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_conversations_return_id ON conversations(return_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  original_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_size_kb INTEGER,
  extraction_status TEXT DEFAULT 'pending',
  extracted_json TEXT DEFAULT '{}',
  confidence REAL,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_return_id ON documents(return_id);
CREATE TABLE IF NOT EXISTS ca_queue (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  assigned_to TEXT,
  priority INTEGER DEFAULT 5,
  flags_count INTEGER DEFAULT 0,
  critical_flags INTEGER DEFAULT 0,
  ai_note TEXT,
  queried_at TEXT,
  approved_at TEXT,
  approved_by TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_ca_queue_priority ON ca_queue(priority);
CREATE TABLE IF NOT EXISTS flags (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  severity TEXT DEFAULT 'warn',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  field TEXT,
  resolved INTEGER DEFAULT 0,
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_flags_return_id ON flags(return_id);
CREATE TABLE IF NOT EXISTS ca_queries (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  message TEXT NOT NULL,
  client_reply TEXT,
  replied_at TEXT,
  notified_whatsapp INTEGER DEFAULT 0,
  reply_to_id TEXT,
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_ca_queries_return_id ON ca_queries(return_id);
CREATE INDEX IF NOT EXISTS idx_ca_queries_to_user_id ON ca_queries(to_user_id);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  return_id TEXT,
  user_id TEXT,
  action TEXT NOT NULL,
  detail TEXT DEFAULT '{}',
  ip_address TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_log_return_id ON audit_log(return_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_user_id ON audit_log(user_id);
CREATE TABLE IF NOT EXISTS challans (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  bsr_code TEXT,
  serial_no TEXT,
  bsr TEXT,
  challan_no TEXT,
  payment_date TEXT,
  amount REAL NOT NULL,
  bank_name TEXT,
  tan TEXT,
  section TEXT,
  remarks TEXT,
  not_in_26as INTEGER DEFAULT 1,
  verified_in_26as INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_challans_return_id ON challans(return_id);
CREATE TABLE IF NOT EXISTS tds2_entries (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  tan TEXT,
  deductor_name TEXT,
  section TEXT DEFAULT '194A',
  head_of_income TEXT DEFAULT 'OS',
  gross_amount REAL DEFAULT 0,
  tds_deducted REAL DEFAULT 0,
  tds_claimed REAL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_tds2_entries_return_id ON tds2_entries(return_id);
CREATE TABLE IF NOT EXISTS schedule_80g (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  donee_name TEXT NOT NULL,
  donee_pan TEXT,
  donee_address TEXT,
  bucket TEXT DEFAULT '100_no_ql',
  cash_amount REAL DEFAULT 0,
  other_amount REAL DEFAULT 0,
  ifsc TEXT,
  txn_ref TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_schedule_80g_return_id ON schedule_80g(return_id);
CREATE TABLE IF NOT EXISTS schedule_80d (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  bucket TEXT NOT NULL,
  insurer_name TEXT,
  policy_number TEXT,
  premium REAL DEFAULT 0,
  preventive REAL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_schedule_80d_return_id ON schedule_80d(return_id);
CREATE TABLE IF NOT EXISTS capital_gain_txns (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  txn_type TEXT NOT NULL,
  isin TEXT,
  description TEXT,
  qty REAL,
  sale_date TEXT,
  purchase_date TEXT,
  sale_price_unit REAL,
  total_sale_value REAL,
  purchase_cost REAL,
  fmv_per_unit REAL,
  total_fmv REAL,
  acquired_before_2018 INTEGER DEFAULT 1,
  cost_improvement REAL DEFAULT 0,
  expenses REAL DEFAULT 0,
  gain REAL,
  property_type TEXT,
  indexed_cost REAL,
  acquisition_before_23jul2024 INTEGER DEFAULT 0,
  dedn_54 REAL DEFAULT 0,
  dedn_54ec REAL DEFAULT 0,
  dedn_54f REAL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_capital_gain_txns_return_id ON capital_gain_txns(return_id);
CREATE TABLE IF NOT EXISTS bf_losses (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  loss_type TEXT NOT NULL,
  assessment_year TEXT NOT NULL,
  loss_amount REAL NOT NULL,
  amount_setoff REAL DEFAULT 0,
  amount_cfwd REAL,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_bf_losses_return_id ON bf_losses(return_id);
CREATE TABLE IF NOT EXISTS foreign_income (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  country_code TEXT NOT NULL,
  tax_id_number TEXT,
  income_type TEXT,
  income_amount REAL NOT NULL,
  tax_paid_outside REAL DEFAULT 0,
  dtaa_applicable INTEGER DEFAULT 0,
  dtaa_section TEXT,
  tax_relief_available REAL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_foreign_income_return_id ON foreign_income(return_id);
CREATE TABLE IF NOT EXISTS assets_liabilities (
  id TEXT PRIMARY KEY,
  return_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  asset_type TEXT NOT NULL,
  description TEXT,
  cost REAL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_assets_liabilities_return_id ON assets_liabilities(return_id);
CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  consented_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ip_address TEXT,
  user_agent TEXT,
  terms_version TEXT DEFAULT 'v1.0',
  privacy_version TEXT DEFAULT 'v1.0',
  cookie_consent INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS api_rate_limits (
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  window_start TEXT NOT NULL,
  request_count INTEGER DEFAULT 1,
  PRIMARY KEY (user_id, endpoint, window_start)
);
