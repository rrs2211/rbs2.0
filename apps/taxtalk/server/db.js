// server/db.js — runs QueryBuilder queries (server/query-builder.js) against
// Cloudflare D1, with the same "who may see and change what" rules the app had
// as Supabase row-level security (ported from ../supabase/*.sql).
//
// ctx is { admin: true } for the server's own work (the API handlers), or
// { user: { id, email }, role } for a signed-in person using the app.

import { TABLES, FOREIGN_KEYS, RETURN_CHILDREN } from './schema.js';

const CA_ROLES = new Set(['ca_staff', 'ca_admin']);
const CLIENT_EDITABLE_RETURN = ['in_progress', 'submitted', 'queried'];
const OWNED_TABLES = new Set(['challans', 'tds2_entries', 'schedule_80g', 'schedule_80d', 'capital_gain_txns', 'bf_losses', 'foreign_income', 'assets_liabilities']);

export class DbError extends Error {
  constructor(message, code = 'TT400') { super(message); this.code = code; }
}

const now = () => new Date().toISOString();
const columns = (t) => TABLES[t].columns;
const hasCol = (t, c) => Object.prototype.hasOwnProperty.call(columns(t), c);
const colType = (t, c) => (columns(t)[c] || [])[0];
const IDENT = /^[a-z_][a-z0-9_]*$/;

function table(name, ctx) {
  if (!IDENT.test(name || '') || !TABLES[name]) throw new DbError(`relation "${name}" does not exist`, '42P01');
  if (TABLES[name].private && !ctx.admin) throw new DbError(`permission denied for table ${name}`, '42501');
  return name;
}
function column(t, c) {
  if (!IDENT.test(c || '') || !hasCol(t, c)) throw new DbError(`column ${t}.${c} does not exist`, '42703');
  return c;
}

// ── Values in and out of SQLite ──────────────────────────────────────────────
function encode(t, c, v) {
  if (v === undefined || v === null) return null;
  const type = colType(t, c);
  if (type === 'json') return JSON.stringify(v);
  if (type === 'bool') return v === true || v === 1 || v === 'true' ? 1 : 0;
  if (type === 'num' || type === 'int') {
    if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) return Number(v);
    if (typeof v === 'boolean') return v ? 1 : 0;
    return typeof v === 'object' ? JSON.stringify(v) : v;
  }
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return v;
}
function decodeRow(t, row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const type = colType(t, k);
    if (v === null) out[k] = null;
    else if (type === 'json') { try { out[k] = JSON.parse(v); } catch { out[k] = v; } }
    else if (type === 'bool') out[k] = !!v;
    else out[k] = v;
  }
  return out;
}

// ── Access rules (were RLS policies) ─────────────────────────────────────────
const ALL = { sql: '1=1', params: [] };
const NONE = { sql: '0=1', params: [] };

function rule(t, op, ctx) {
  if (ctx.admin) return ALL;
  const uid = ctx.user.id;
  const ca = CA_ROLES.has(ctx.role);
  const own = (col = 'user_id') => ({ sql: `${col} = ?`, params: [uid] });
  const ownReturn = { sql: 'return_id IN (SELECT id FROM returns WHERE user_id = ?)', params: [uid] };
  if (op === 'select') {
    if (t === 'profiles') return ca ? ALL : own('id');
    if (t === 'flags') return ca ? ALL : ownReturn;
    if (t === 'ca_queries') return ca ? ALL : { sql: '(to_user_id = ? OR from_user_id = ? OR return_id IN (SELECT id FROM returns WHERE user_id = ?))', params: [uid, uid, uid] };
    if (t === 'audit_log') return ctx.role === 'ca_admin' ? ALL : NONE;
    if (t === 'consent_records') return ctx.role === 'ca_admin' ? ALL : own();
    return ca ? ALL : own();
  }
  if (op === 'update') {
    if (t === 'profiles') return ca ? ALL : own('id');
    if (t === 'returns') return ca ? ALL : { sql: `user_id = ? AND status IN (${CLIENT_EDITABLE_RETURN.map(() => '?').join(',')})`, params: [uid, ...CLIENT_EDITABLE_RETURN] };
    if (t === 'documents') return ca ? ALL : own();
    if (t === 'ca_queries') return ca ? ALL : own('to_user_id');
    if (OWNED_TABLES.has(t)) return ca ? ALL : own();
    if (t === 'audit_log' || t === 'consent_records') return NONE;
    return ca ? ALL : NONE;
  }
  if (op === 'delete') {
    if (t === 'returns') return ca ? { sql: "status <> 'filed'", params: [] } : { sql: "user_id = ? AND status IN ('in_progress','submitted')", params: [uid] };
    if (OWNED_TABLES.has(t)) return ca ? ALL : own();
    return NONE;
  }
  return NONE;
}

async function checkInsert(db, t, row, ctx) {
  if (ctx.admin) return;
  const uid = ctx.user.id;
  const ca = CA_ROLES.has(ctx.role);
  const deny = () => { throw new DbError(`new row violates row-level security policy for table "${t}"`, '42501'); };
  const ownsReturn = async (id) => !!(await db.prepare('SELECT 1 FROM returns WHERE id = ? AND user_id = ?').bind(id, uid).first());
  switch (t) {
    case 'profiles': return deny();
    case 'audit_log': if (row.user_id == null) row.user_id = uid; return;
    case 'consent_records': return row.user_id === uid ? undefined : deny();
    case 'flags': return ca || (await ownsReturn(row.return_id)) ? undefined : deny();
    case 'ca_queries': {
      if (row.from_user_id === uid) return;
      if (ca) {
        const r = await db.prepare('SELECT status FROM returns WHERE id = ?').bind(row.return_id).first();
        if (r && r.status !== 'filed') return;
      }
      return deny();
    }
    default:
      if (ca || row.user_id === uid) return;
      return deny();
  }
}

function checkUpdate(t, before, values, ctx) {
  if (ctx.admin) return;
  const ca = CA_ROLES.has(ctx.role);
  if (!ca && 'user_id' in values && values.user_id !== before.user_id) throw new DbError('You cannot move a record to another user.', '42501');
  if (t === 'profiles') {
    if ('role' in values && values.role !== before.role && ctx.role !== 'ca_admin') throw new DbError('Only an admin can change roles.', '42501');
    if (before.identity_locked) {
      for (const f of ['full_name', 'pan', 'dob']) {
        if (f in values && (values[f] ?? null) !== (before[f] ?? null) && !ca) {
          throw new DbError('Identity fields (name, PAN, DOB) cannot be changed once locked. Contact your CA.', 'P0001');
        }
      }
      if ('identity_locked' in values && !values.identity_locked) throw new DbError('Identity lock cannot be removed once set.', 'P0001');
    }
  }
  if (t === 'returns' && !ca) {
    if (['approved', 'filed'].includes(before.status)) throw new DbError(`Return is ${before.status} and cannot be modified. Contact your CA.`, 'P0001');
    if ('status' in values && ['approved', 'filed'].includes(values.status)) throw new DbError('Only your CA can approve or file a return.', '42501');
    for (const f of ['acknowledgement_no', 'filed_at', 'filed_by']) if (f in values) throw new DbError('Only your CA can record filing details.', '42501');
  }
}

// ── Select strings: "*, returns(id, flags(*)), from_profile:from_user_id(id, full_name)" ──
function splitTop(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
export function parseSelect(s) {
  const tree = { star: false, cols: [], embeds: [] };
  for (const item of splitTop(String(s || '*').replace(/\s+/g, ' '))) {
    const open = item.indexOf('(');
    if (open >= 0) {
      let head = item.slice(0, open).trim();
      const inner = item.slice(open + 1, item.lastIndexOf(')'));
      head = head.split('!')[0];
      const [a, b] = head.includes(':') ? head.split(':').map((x) => x.trim()) : [head, head];
      tree.embeds.push({ alias: a, name: b, tree: parseSelect(inner) });
    } else if (item === '*') tree.star = true;
    else {
      const clean = item.split('::')[0].trim();
      const [a, b] = clean.includes(':') ? clean.split(':').map((x) => x.trim()) : [clean, clean];
      tree.cols.push({ alias: a, name: b });
    }
  }
  return tree;
}

function resolveEmbed(base, name) {
  if (hasCol(base, name) && FOREIGN_KEYS[name]) return { kind: 'one', target: FOREIGN_KEYS[name], local: name, remote: 'id' };
  if (!TABLES[name] || TABLES[name].private) throw new DbError(`Could not find a relationship between '${base}' and '${name}'`, 'PGRST200');
  const baseCols = Object.keys(columns(base));
  const singular = name.replace(/s$/, '') + '_id';
  const local = baseCols.find((c) => c === singular && FOREIGN_KEYS[c] === name) || baseCols.find((c) => FOREIGN_KEYS[c] === name);
  if (local) return { kind: 'one', target: name, local, remote: 'id' };
  const back = Object.keys(columns(name)).find((c) => FOREIGN_KEYS[c] === base);
  if (back) return { kind: 'many', target: name, local: 'id', remote: back };
  if (hasCol(base, 'return_id') && hasCol(name, 'return_id')) return { kind: 'many', target: name, local: 'return_id', remote: 'return_id' };
  throw new DbError(`Could not find a relationship between '${base}' and '${name}'`, 'PGRST200');
}

function project(t, row, tree) {
  if (tree.star && !tree.cols.length) return row;
  const out = {};
  if (tree.star) Object.assign(out, row);
  for (const c of tree.cols) { column(t, c.name); out[c.alias] = row[c.name]; }
  for (const e of tree.embeds) out[e.alias] = row[e.alias];
  return out;
}

async function attachEmbeds(db, ctx, t, rows, tree) {
  for (const e of tree.embeds) {
    const rel = resolveEmbed(t, e.name);
    const keys = [...new Set(rows.map((r) => r[rel.local]).filter((v) => v != null))];
    let related = [];
    if (keys.length) {
      const r = rule(rel.target, 'select', ctx);
      const sql = `SELECT * FROM ${rel.target} WHERE (${r.sql}) AND ${rel.remote} IN (${keys.map(() => '?').join(',')})`;
      related = ((await db.prepare(sql).bind(...r.params, ...keys).all()).results || []).map((x) => decodeRow(rel.target, x));
      await attachEmbeds(db, ctx, rel.target, related, e.tree);
    }
    for (const row of rows) {
      const match = related.filter((x) => x[rel.remote] === row[rel.local]).map((x) => project(rel.target, x, e.tree));
      row[e.alias] = rel.kind === 'one' ? (match[0] || null) : match;
    }
  }
  return rows;
}

// ── Filters ──────────────────────────────────────────────────────────────────
function filterSql(t, col, op, val, params) {
  column(t, col);
  const enc = (v) => encode(t, col, v);
  switch (op) {
    case 'eq': if (val === null) return `${col} IS NULL`; params.push(enc(val)); return `${col} = ?`;
    case 'neq': if (val === null) return `${col} IS NOT NULL`; params.push(enc(val)); return `${col} <> ?`;
    case 'gt': params.push(enc(val)); return `${col} > ?`;
    case 'gte': params.push(enc(val)); return `${col} >= ?`;
    case 'lt': params.push(enc(val)); return `${col} < ?`;
    case 'lte': params.push(enc(val)); return `${col} <= ?`;
    case 'like': case 'ilike': params.push(String(val).replace(/\*/g, '%')); return `${col} LIKE ?`;
    case 'is':
      if (val === null || val === 'null') return `${col} IS NULL`;
      params.push(val === true || val === 'true' ? 1 : 0); return `${col} = ?`;
    case 'in': {
      const list = Array.isArray(val) ? val : String(val).replace(/^\(|\)$/g, '').split(',').map((x) => x.trim().replace(/^"|"$/g, ''));
      if (!list.length) return '0=1';
      for (const v of list) params.push(enc(v));
      return `${col} IN (${list.map(() => '?').join(',')})`;
    }
    default: throw new DbError(`Unsupported filter "${op}"`, 'PGRST100');
  }
}
function orSql(t, expr, params) {
  const parts = splitTop(expr).map((p) => {
    const m = /^([a-z_][a-z0-9_]*)\.(not\.)?([a-z]+)\.(.*)$/.exec(p);
    if (!m) throw new DbError(`Could not parse filter "${p}"`, 'PGRST100');
    let v = m[4];
    if (v === 'null') v = null;
    const sql = filterSql(t, m[1], m[3], v, params);
    return m[2] ? `NOT (${sql})` : sql;
  });
  return `(${parts.join(' OR ')})`;
}
function whereSql(t, q, r) {
  const params = [...r.params];
  const parts = [`(${r.sql})`];
  for (const [c, op, v] of q.filters || []) parts.push(filterSql(t, c, op, v, params));
  for (const expr of q.or || []) parts.push(orSql(t, expr, params));
  return { sql: parts.join(' AND '), params };
}

function shape(rows, q) {
  if (q.single === 'single') {
    if (rows.length !== 1) throw new DbError('JSON object requested, multiple (or no) rows returned', 'PGRST116');
    return rows[0];
  }
  if (q.single === 'maybe') {
    if (rows.length > 1) throw new DbError('JSON object requested, multiple (or no) rows returned', 'PGRST116');
    return rows[0] || null;
  }
  return rows;
}

function cleanValues(t, values, dropped) {
  const out = {};
  for (const [k, v] of Object.entries(values || {})) {
    if (v === undefined) continue;
    if (hasCol(t, k)) out[k] = v; else dropped.add(k);
  }
  return out;
}

// ── The four operations ──────────────────────────────────────────────────────
async function runSelect(db, ctx, t, q) {
  const tree = parseSelect(q.select);
  const w = whereSql(t, q, rule(t, 'select', ctx));
  let sql = `SELECT * FROM ${t} WHERE ${w.sql}`;
  if (q.order && q.order.length) {
    sql += ' ORDER BY ' + q.order.map(([c, asc]) => { column(t, c); return asc ? `${c} IS NULL, ${c} ASC` : `${c} IS NULL DESC, ${c} DESC`; }).join(', ');
  }
  if (q.limit != null) { sql += ' LIMIT ?'; w.params.push(Number(q.limit)); if (q.offset != null) { sql += ' OFFSET ?'; w.params.push(Number(q.offset)); } }
  const rows = ((await db.prepare(sql).bind(...w.params).all()).results || []).map((r) => decodeRow(t, r));
  await attachEmbeds(db, ctx, t, rows, tree);
  return rows.map((r) => project(t, r, tree));
}

async function returningRows(db, ctx, t, q, rows) {
  if (!q.returning) return null;
  const tree = parseSelect(q.select);
  await attachEmbeds(db, ctx, t, rows, tree);
  return shape(rows.map((r) => project(t, r, tree)), q);
}

async function runInsert(db, ctx, t, q, dropped) {
  const list = Array.isArray(q.values) ? q.values : [q.values];
  const stmts = [];
  for (const raw of list) {
    const row = cleanValues(t, raw, dropped);
    if (colType(t, 'id') === 'id' && !row.id) row.id = crypto.randomUUID();
    await checkInsert(db, t, row, ctx);
    const keys = Object.keys(row);
    stmts.push(db.prepare(`INSERT INTO ${t} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')}) RETURNING *`)
      .bind(...keys.map((k) => encode(t, k, row[k]))));
  }
  if (!stmts.length) return q.returning ? shape([], q) : null;
  const results = await db.batch(stmts);
  const rows = results.flatMap((r) => r.results || []).map((r) => decodeRow(t, r));
  return returningRows(db, ctx, t, q, rows);
}

async function runUpdate(db, ctx, t, q, dropped) {
  const values = cleanValues(t, q.values, dropped);
  delete values.id;
  const w = whereSql(t, q, rule(t, 'update', ctx));
  const before = ((await db.prepare(`SELECT * FROM ${t} WHERE ${w.sql}`).bind(...w.params).all()).results || []).map((r) => decodeRow(t, r));
  for (const b of before) checkUpdate(t, b, values, ctx);
  if (!before.length) return returningRows(db, ctx, t, q, []);
  if (hasCol(t, 'updated_at') && !('updated_at' in values)) values.updated_at = now();
  const keys = Object.keys(values);
  if (!keys.length) return returningRows(db, ctx, t, q, before);
  const stmts = [];
  for (let i = 0; i < before.length; i += 50) {
    const ids = before.slice(i, i + 50).map((b) => b.id);
    stmts.push(db.prepare(`UPDATE ${t} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id IN (${ids.map(() => '?').join(',')}) RETURNING *`)
      .bind(...keys.map((k) => encode(t, k, values[k])), ...ids));
  }
  const rows = (await db.batch(stmts)).flatMap((r) => r.results || []).map((r) => decodeRow(t, r));
  return returningRows(db, ctx, t, q, rows);
}

async function runDelete(db, ctx, t, q) {
  const w = whereSql(t, q, rule(t, 'delete', ctx));
  const doomed = ((await db.prepare(`SELECT * FROM ${t} WHERE ${w.sql}`).bind(...w.params).all()).results || []).map((r) => decodeRow(t, r));
  if (!doomed.length) return returningRows(db, ctx, t, q, []);
  const ids = doomed.map((d) => d.id);
  const marks = ids.map(() => '?').join(',');
  const stmts = [];
  if (t === 'returns') {
    for (const d of doomed) {
      stmts.push(db.prepare('INSERT INTO audit_log (return_id, user_id, action, detail) VALUES (?, ?, ?, ?)').bind(
        d.id, ctx.admin ? null : ctx.user.id, 'return_hard_deleted',
        JSON.stringify({ assessment_year: d.assessment_year, status: d.status, itr_form: d.itr_form, user_id: d.user_id, deleted_at: now() })));
    }
    for (const child of RETURN_CHILDREN) stmts.push(db.prepare(`DELETE FROM ${child} WHERE return_id IN (${marks})`).bind(...ids));
  }
  stmts.push(db.prepare(`DELETE FROM ${t} WHERE id IN (${marks})`).bind(...ids));
  await db.batch(stmts);
  return returningRows(db, ctx, t, q, doomed);
}

// Runs one query. Returns { data, error } like supabase-js.
export async function execute(db, q, ctx) {
  const dropped = new Set();
  try {
    const t = table(q.table, ctx);
    let data;
    if (q.op === 'select') data = shape(await runSelect(db, ctx, t, q), q);
    else if (q.op === 'insert') data = await runInsert(db, ctx, t, q, dropped);
    else if (q.op === 'update') data = await runUpdate(db, ctx, t, q, dropped);
    else if (q.op === 'delete') data = await runDelete(db, ctx, t, q);
    else throw new DbError(`Unsupported operation "${q.op}"`, 'PGRST100');
    if (dropped.size) console.warn(`taxtalk db: ignored unknown ${q.table} columns: ${[...dropped].join(', ')}`);
    return { data, error: null };
  } catch (e) {
    let code = e.code || 'TT500', message = e.message || String(e);
    if (/UNIQUE constraint failed/.test(message)) { code = '23505'; message = 'duplicate key value violates unique constraint'; }
    else if (/NOT NULL constraint failed: \w+\.(\w+)/.test(message)) { code = '23502'; message = `null value in column "${RegExp.$1}" violates not-null constraint`; }
    else if (!(e instanceof DbError)) console.error('taxtalk db error', q && q.table, q && q.op, e && e.stack);
    return { data: null, error: { message, code } };
  }
}
