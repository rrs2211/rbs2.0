// server/schema.js — TaxTalk's tables on Cloudflare D1 (SQLite), ported from the
// Supabase migrations in ../supabase. One source of truth: `npm run db:schema`
// writes d1/schema.sql from this file, and the query engine (db.js) uses the
// column types to turn SQLite values back into JSON, booleans and numbers.
//
// Types: id (uuid text, generated), text, num, int, bool, json, ts (ISO text), serial.
// Default values are SQL expressions. "now" = current time as ISO text.

const NOW = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))";

export const TABLES = {
  // Login accounts (was Supabase auth.users). Never readable through the data API.
  users: {
    private: true,
    columns: {
      id: ['id'], email: ['text', null, 'NOT NULL UNIQUE COLLATE NOCASE'], password_hash: ['text', null, 'NOT NULL'],
      token_version: ['int', '0'], reset_token_hash: ['text'], reset_expires_at: ['ts'],
      last_sign_in_at: ['ts'], created_at: ['ts', NOW],
    },
  },
  profiles: {
    columns: {
      id: ['id'], role: ['text', "'client'"], full_name: ['text'], phone: ['text'], pan: ['text'], email: ['text'],
      firm_id: ['text', "'rb_shah'"], dob: ['text'], aadhaar: ['text'], aadhaar_last4: ['text'], locality: ['text'],
      state_code: ['text'], pin_code: ['text'], city: ['text'], kyc_complete: ['bool', '0'], identity_locked: ['bool', '0'],
      terms_accepted: ['bool', '0'], terms_accepted_at: ['ts'], created_at: ['ts', NOW], updated_at: ['ts', NOW],
    },
  },
  returns: {
    columns: {
      id: ['id'], user_id: ['text', null, 'NOT NULL'], assessment_year: ['text', "'2026-27'"], itr_form: ['text'], profile: ['text'],
      status: ['text', "'in_progress'"], extracted_data: ['json', "'{}'"], computation: ['json', "'{}'"], itr_json: ['json', "'{}'"],
      old_regime_tax: ['num'], new_regime_tax: ['num'], chosen_regime: ['text'], refund_amount: ['num', '0'], balance_due: ['num', '0'],
      acknowledgement_no: ['text'], filed_at: ['ts'], filed_by: ['text'], submitted_at: ['ts'],
      ais_version: ['int', '1'], ais_last_imported: ['ts'], computation_locked: ['bool', '0'],
      std_ded_old: ['num'], std_ded_new: ['num'], total_tds_salary: ['num', '0'], total_tds_non_salary: ['num', '0'],
      fee_234f: ['num', '0'], int_234b: ['num', '0'], family_pension: ['num', '0'], perquisites: ['num', '0'], profits_in_lieu: ['num', '0'],
      employer_category: ['text', "'OTH'"], filing_section: ['text', "'11'"],
      has_foreign_income: ['bool', '0'], has_bf_losses: ['bool', '0'], residential_status: ['text', "'RES'"], is_director: ['bool', '0'],
      has_unlisted_shares: ['bool', '0'], amt_applicable: ['bool', '0'], amt_tax: ['num', '0'], ltcg_pre_23jul2024: ['num', '0'],
      created_at: ['ts', NOW], updated_at: ['ts', NOW],
    },
    indexes: ['user_id', 'status', 'assessment_year'],
  },
  conversations: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], role: ['text', null, 'NOT NULL'],
      content: ['text', null, 'NOT NULL'], step: ['text'], metadata: ['json', "'{}'"], created_at: ['ts', NOW],
    },
    indexes: ['return_id', 'user_id'],
  },
  documents: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], doc_type: ['text', null, 'NOT NULL'],
      original_name: ['text', null, 'NOT NULL'], storage_path: ['text', null, 'NOT NULL'], file_size_kb: ['int'],
      extraction_status: ['text', "'pending'"], extracted_json: ['json', "'{}'"], confidence: ['num'], created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  ca_queue: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL UNIQUE'], user_id: ['text', null, 'NOT NULL'], assigned_to: ['text'],
      priority: ['int', '5'], flags_count: ['int', '0'], critical_flags: ['int', '0'], ai_note: ['text'],
      queried_at: ['ts'], approved_at: ['ts'], approved_by: ['text'], created_at: ['ts', NOW], updated_at: ['ts', NOW],
    },
    indexes: ['priority'],
  },
  flags: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], severity: ['text', "'warn'"], title: ['text', null, 'NOT NULL'],
      body: ['text', null, 'NOT NULL'], field: ['text'], resolved: ['bool', '0'], resolved_by: ['text'], resolved_at: ['ts'],
      created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  ca_queries: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], from_user_id: ['text', null, 'NOT NULL'], to_user_id: ['text', null, 'NOT NULL'],
      message: ['text', null, 'NOT NULL'], client_reply: ['text'], replied_at: ['ts'], notified_whatsapp: ['bool', '0'],
      reply_to_id: ['text'], is_read: ['bool', '0'], created_at: ['ts', NOW],
    },
    indexes: ['return_id', 'to_user_id'],
  },
  audit_log: {
    columns: {
      id: ['serial'], return_id: ['text'], user_id: ['text'], action: ['text', null, 'NOT NULL'], detail: ['json', "'{}'"],
      ip_address: ['text'], created_at: ['ts', NOW],
    },
    indexes: ['return_id', 'user_id'],
  },
  challans: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], type: ['text', null, 'NOT NULL'],
      bsr_code: ['text'], serial_no: ['text'], bsr: ['text'], challan_no: ['text'], payment_date: ['text'], amount: ['num', null, 'NOT NULL'],
      bank_name: ['text'], tan: ['text'], section: ['text'], remarks: ['text'], not_in_26as: ['bool', '1'], verified_in_26as: ['bool', '0'],
      created_at: ['ts', NOW], updated_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  tds2_entries: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], tan: ['text'], deductor_name: ['text'],
      section: ['text', "'194A'"], head_of_income: ['text', "'OS'"], gross_amount: ['num', '0'], tds_deducted: ['num', '0'],
      tds_claimed: ['num', '0'], created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  schedule_80g: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], donee_name: ['text', null, 'NOT NULL'],
      donee_pan: ['text'], donee_address: ['text'], bucket: ['text', "'100_no_ql'"], cash_amount: ['num', '0'], other_amount: ['num', '0'],
      ifsc: ['text'], txn_ref: ['text'], created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  schedule_80d: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], bucket: ['text', null, 'NOT NULL'],
      insurer_name: ['text'], policy_number: ['text'], premium: ['num', '0'], preventive: ['num', '0'], created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  capital_gain_txns: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], txn_type: ['text', null, 'NOT NULL'],
      isin: ['text'], description: ['text'], qty: ['num'], sale_date: ['text'], purchase_date: ['text'], sale_price_unit: ['num'],
      total_sale_value: ['num'], purchase_cost: ['num'], fmv_per_unit: ['num'], total_fmv: ['num'], acquired_before_2018: ['bool', '1'],
      cost_improvement: ['num', '0'], expenses: ['num', '0'], gain: ['num'], property_type: ['text'], indexed_cost: ['num'],
      acquisition_before_23jul2024: ['bool', '0'], dedn_54: ['num', '0'], dedn_54ec: ['num', '0'], dedn_54f: ['num', '0'],
      created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  bf_losses: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], loss_type: ['text', null, 'NOT NULL'],
      assessment_year: ['text', null, 'NOT NULL'], loss_amount: ['num', null, 'NOT NULL'], amount_setoff: ['num', '0'], amount_cfwd: ['num'],
      created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  foreign_income: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], country_code: ['text', null, 'NOT NULL'],
      tax_id_number: ['text'], income_type: ['text'], income_amount: ['num', null, 'NOT NULL'], tax_paid_outside: ['num', '0'],
      dtaa_applicable: ['bool', '0'], dtaa_section: ['text'], tax_relief_available: ['num', '0'], created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  assets_liabilities: {
    columns: {
      id: ['id'], return_id: ['text', null, 'NOT NULL'], user_id: ['text', null, 'NOT NULL'], asset_type: ['text', null, 'NOT NULL'],
      description: ['text'], cost: ['num', '0'], created_at: ['ts', NOW],
    },
    indexes: ['return_id'],
  },
  consent_records: {
    columns: {
      id: ['id'], user_id: ['text', null, 'NOT NULL'], consented_at: ['ts', NOW], ip_address: ['text'], user_agent: ['text'],
      terms_version: ['text', "'v1.0'"], privacy_version: ['text', "'v1.0'"], cookie_consent: ['bool', '1'],
    },
  },
  api_rate_limits: {
    private: true,
    columns: {
      user_id: ['text', null, 'NOT NULL'], endpoint: ['text', null, 'NOT NULL'], window_start: ['text', null, 'NOT NULL'],
      request_count: ['int', '1'],
    },
    primaryKey: ['user_id', 'endpoint', 'window_start'],
  },
};

// Many-to-one links, for embeds like returns(...) or from_profile:from_user_id(...).
export const FOREIGN_KEYS = {
  user_id: 'profiles', from_user_id: 'profiles', to_user_id: 'profiles', assigned_to: 'profiles',
  approved_by: 'profiles', filed_by: 'profiles', resolved_by: 'profiles', return_id: 'returns', reply_to_id: 'ca_queries',
};

// Deleting a return removes its child rows (ON DELETE CASCADE in Postgres).
export const RETURN_CHILDREN = [
  'conversations', 'documents', 'ca_queue', 'flags', 'ca_queries', 'challans', 'tds2_entries', 'schedule_80g',
  'schedule_80d', 'capital_gain_txns', 'bf_losses', 'foreign_income', 'assets_liabilities',
];

const SQL_TYPE = { id: 'TEXT PRIMARY KEY', serial: 'INTEGER PRIMARY KEY AUTOINCREMENT', text: 'TEXT', ts: 'TEXT', json: 'TEXT', num: 'REAL', int: 'INTEGER', bool: 'INTEGER' };

// One CREATE ... IF NOT EXISTS statement per table and index.
export function schemaStatements() {
  const out = [];
  for (const [name, t] of Object.entries(TABLES)) {
    const cols = Object.entries(t.columns).map(([c, [type, def, extra]]) =>
      `  ${c} ${SQL_TYPE[type]}${def != null ? ` DEFAULT ${def}` : ''}${extra ? ' ' + extra : ''}`);
    if (t.primaryKey) cols.push(`  PRIMARY KEY (${t.primaryKey.join(', ')})`);
    out.push(`CREATE TABLE IF NOT EXISTS ${name} (\n${cols.join(',\n')}\n)`);
    for (const c of t.indexes || []) out.push(`CREATE INDEX IF NOT EXISTS idx_${name}_${c} ON ${name}(${c})`);
  }
  return out;
}

export function schemaSql() {
  return ['-- GENERATED from server/schema.js by `npm run db:schema`. Safe to run more than once.', '',
    ...schemaStatements().map((s) => s + ';')].join('\n') + '\n';
}

// Creates any missing tables. The worker runs this once per instance, so a new
// or empty D1 database needs no manual setup. Adding a table here adds it on the
// next deploy; adding a column to an existing table still needs an ALTER TABLE.
let ensured = null;
export function ensureSchema(db) {
  if (!ensured) ensured = db.batch(schemaStatements().map((s) => db.prepare(s))).catch((e) => { ensured = null; throw e; });
  return ensured;
}
