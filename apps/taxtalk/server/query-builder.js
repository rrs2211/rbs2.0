// server/query-builder.js — a small stand-in for the supabase-js query builder.
// The app's screens and the API handlers were written against supabase-js
// (from('x').select().eq().order().single() ...). This keeps that exact call
// shape, collects the query as plain JSON, and hands it to an executor:
// in the browser the executor POSTs it to /taxtalk/api/db; on the worker it
// runs it straight against D1 (server/db.js).

export class QueryBuilder {
  constructor(table, run) {
    this._run = run;
    this.q = { table, op: 'select', select: '*', filters: [], or: [], order: [], limit: null, offset: null, single: null, values: null, returning: false };
  }
  select(cols = '*') {
    if (this.q.op === 'select') this.q.select = cols;
    else { this.q.returning = true; this.q.select = cols; }
    return this;
  }
  insert(values) { this.q.op = 'insert'; this.q.values = values; return this; }
  update(values) { this.q.op = 'update'; this.q.values = values; return this; }
  upsert(values, opts = {}) { this.q.op = 'upsert'; this.q.values = values; this.q.onConflict = opts.onConflict || 'id'; return this; }
  delete() { this.q.op = 'delete'; return this; }
  _f(col, op, val) { this.q.filters.push([col, op, val === undefined ? null : val]); return this; }
  eq(c, v) { return this._f(c, 'eq', v); }
  neq(c, v) { return this._f(c, 'neq', v); }
  gt(c, v) { return this._f(c, 'gt', v); }
  gte(c, v) { return this._f(c, 'gte', v); }
  lt(c, v) { return this._f(c, 'lt', v); }
  lte(c, v) { return this._f(c, 'lte', v); }
  like(c, v) { return this._f(c, 'like', v); }
  ilike(c, v) { return this._f(c, 'ilike', v); }
  is(c, v) { return this._f(c, 'is', v); }
  in(c, v) { return this._f(c, 'in', v); }
  match(obj) { for (const [k, v] of Object.entries(obj || {})) this.eq(k, v); return this; }
  filter(c, op, v) { return this._f(c, op, v); }
  or(expr) { this.q.or.push(String(expr)); return this; }
  order(col, opts = {}) { this.q.order.push([col, opts.ascending !== false]); return this; }
  limit(n) { this.q.limit = n; return this; }
  range(from, to) { this.q.offset = from; this.q.limit = to - from + 1; return this; }
  single() { this.q.single = 'single'; return this; }
  maybeSingle() { this.q.single = 'maybe'; return this; }
  _exec() {
    if (!this._p) {
      this._p = Promise.resolve()
        .then(() => this._run(this.q))
        .then((r) => r || { data: null, error: null },
              (e) => ({ data: null, error: { message: (e && e.message) || String(e), code: e && e.code } }));
    }
    return this._p;
  }
  then(ok, fail) { return this._exec().then(ok, fail); }
  catch(fail) { return this._exec().catch(fail); }
  finally(fn) { return this._exec().finally(fn); }
}
