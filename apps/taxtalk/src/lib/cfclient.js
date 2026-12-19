// src/lib/cfclient.js — TaxTalk's own data and sign-in client, talking to the
// rbshah.co.in Cloudflare worker (D1 + R2). It offers the slice of the
// supabase-js interface the app uses, so the screens did not need rewriting:
//   client.from('table')...   queries, sent to /taxtalk/api/db
//   client.auth.*             sign-in, sent to /taxtalk/api/auth/*
//   client.channel(...)       "live" updates, done by polling every 15 seconds

import { QueryBuilder } from '../../server/query-builder.js';

const API = '/taxtalk/api';
const KEY = 'taxtalk-session';
const POLL_MS = 15000;

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.expires_at > Date.now() / 1000) return s;
  } catch { /* ignore */ }
  return null;
}

export function createClient() {
  let session = loadSession();
  const listeners = new Set();

  function setSession(next, event) {
    session = next || null;
    if (session) localStorage.setItem(KEY, JSON.stringify(session)); else localStorage.removeItem(KEY);
    for (const fn of listeners) { try { fn(event, session); } catch (e) { console.error(e); } }
  }

  async function call(path, body, auth = true) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth && session) headers.Authorization = `Bearer ${session.access_token}`;
    const res = await fetch(`${API}/${path}`, { method: 'POST', headers, body: JSON.stringify(body || {}) });
    let data = {};
    try { data = await res.json(); } catch { /* ignore */ }
    if (res.status === 401 && auth && session) setSession(null, 'SIGNED_OUT');
    if (!res.ok) { const e = new Error(data.message || data.error?.message || `Request failed (${res.status})`); e.status = res.status; throw e; }
    return data;
  }

  // A reset link lands on /reset-password#reset_token=...: swap it for a session.
  const ready = (async () => {
    const m = /[#&]reset_token=([\w-]+)/.exec(typeof location !== 'undefined' ? location.hash : '');
    if (m) {
      history.replaceState(null, '', location.pathname.replace(/reset-password\/?$/, ''));
      try {
        const r = await call('auth/reset', { token: m[1] }, false);
        sessionStorage.setItem('taxtalk-recovery', '1');
        setSession(r.session, 'PASSWORD_RECOVERY');
      } catch (e) { sessionStorage.setItem('taxtalk-recovery-error', e.message); }
      return;
    }
    if (session) {
      // Renew a still-valid session (sliding 30 days); drop it if the server rejects it.
      try { const r = await call('auth/session'); setSession(r.session, 'TOKEN_REFRESHED'); }
      catch (e) { if (e.status === 401 || e.status === 403) setSession(null, 'SIGNED_OUT'); }
    }
  })();

  const auth = {
    async getSession() { await ready; return { data: { session }, error: null }; },
    onAuthStateChange(fn) {
      listeners.add(fn);
      return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } };
    },
    async signUp({ email, password }) {
      try { const r = await call('auth/signup', { email, password }, false); setSession(r.session, 'SIGNED_IN'); return { data: { user: r.session.user, session: r.session }, error: null }; }
      catch (e) { return { data: { user: null, session: null }, error: e }; }
    },
    async signInWithPassword({ email, password }) {
      try { const r = await call('auth/login', { email, password }, false); setSession(r.session, 'SIGNED_IN'); return { data: { user: r.session.user, session: r.session }, error: null }; }
      catch (e) { return { data: { user: null, session: null }, error: e }; }
    },
    async signOut(opts = {}) {
      try { if (session) await call('auth/logout', { scope: opts.scope || 'local' }); } catch { /* ignore */ }
      setSession(null, 'SIGNED_OUT');
      return { error: null };
    },
    async resetPasswordForEmail(email, opts = {}) {
      try { await call('auth/reset-request', { email, redirectTo: opts.redirectTo }, false); return { data: {}, error: null }; }
      catch (e) { return { data: null, error: e }; }
    },
    async updateUser({ password }) {
      try { const r = await call('auth/password', { password }); setSession(r.session, 'USER_UPDATED'); return { data: { user: r.session.user }, error: null }; }
      catch (e) { return { data: { user: null }, error: e }; }
    },
  };

  const run = async (q) => {
    await ready;
    try { return await call('db', q); }
    catch (e) { return { data: null, error: { message: e.message, code: String(e.status || '') } }; }
  };

  return {
    auth,
    from: (table) => new QueryBuilder(table, run),
    channel() {
      const ch = {
        _cbs: [], _timer: null,
        on(_type, _filter, cb) { this._cbs.push(cb); return this; },
        subscribe() {
          if (!this._timer) this._timer = setInterval(() => {
            if (document.visibilityState === 'hidden') return;
            for (const cb of this._cbs) { try { cb({ eventType: 'POLL' }); } catch (e) { console.error(e); } }
          }, POLL_MS);
          return this;
        },
        unsubscribe() { clearInterval(this._timer); this._timer = null; },
      };
      return ch;
    },
    removeChannel(ch) { if (ch && ch.unsubscribe) ch.unsubscribe(); },
  };
}
