// server/auth.js — TaxTalk sign-in on the site worker (replaces Supabase Auth).
// Email + password accounts in the D1 `users` table, passwords hashed with
// PBKDF2-SHA256, sessions as signed tokens (HMAC-SHA256 with the
// TAXTALK_AUTH_SECRET worker secret). Changing a password, or "sign out
// everywhere", bumps token_version and so ends every older session.
//
// Endpoints (all POST, JSON), under /taxtalk/api/auth/:
//   signup {email,password}  login {email,password}  session (Bearer)  logout (Bearer, everywhere)
//   password {password} (Bearer)  reset-request {email,redirectTo}  reset {token}
// Reset emails go through Resend (RESEND_API_KEY) or Brevo (BREVO_API_KEY), both free tiers.

const enc = new TextEncoder();
const SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 100000; // the Workers maximum
const RESET_MINUTES = 60;

const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

export class AuthError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function secret(env) {
  const s = env.TAXTALK_AUTH_SECRET;
  if (!s || s.length < 32) throw new AuthError('TaxTalk sign-in is not set up yet (TAXTALK_AUTH_SECRET is missing).', 503);
  return s;
}
async function hmacKey(env) {
  return crypto.subtle.importKey('raw', enc.encode(secret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function hmac(env, text) {
  return b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(text)));
}
async function sha256(text) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(text))); }

function equal(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ── Passwords ────────────────────────────────────────────────────────────────
async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64u(salt)}$${await pbkdf2(password, salt, PBKDF2_ITERATIONS)}`;
}
async function verifyPassword(password, stored) {
  const [scheme, iter, salt, hash] = String(stored || '').split('$');
  if (scheme !== 'pbkdf2') return false;
  return equal(await pbkdf2(password, fromB64u(salt), Number(iter)), hash);
}
function checkPassword(p) {
  if (typeof p !== 'string' || p.length < 8) throw new AuthError('Password should be at least 8 characters.');
  if (p.length > 200) throw new AuthError('Password is too long.');
}
function normEmail(e) {
  const email = String(e || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new AuthError('Please enter a valid email address.');
  return email;
}

// ── Session tokens ───────────────────────────────────────────────────────────
async function issue(env, user) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
  const body = b64u(enc.encode(JSON.stringify({ sub: user.id, email: user.email, v: user.token_version || 0, exp })));
  const token = `tt1.${body}.${await hmac(env, body)}`;
  return { access_token: token, token_type: 'bearer', expires_at: exp, user: { id: user.id, email: user.email } };
}

// Returns { id, email, role } for a valid token, or null.
export async function userFromRequest(request, env, db) {
  const h = request.headers.get('Authorization') || '';
  if (!h.startsWith('Bearer ')) return null;
  const [tag, body, sig] = h.slice(7).split('.');
  if (tag !== 'tt1' || !body || !sig) return null;
  if (!equal(await hmac(env, body), sig)) return null;
  let claims;
  try { claims = JSON.parse(new TextDecoder().decode(fromB64u(body))); } catch { return null; }
  if (!claims.exp || claims.exp < Date.now() / 1000) return null;
  const row = await db.prepare('SELECT u.id, u.email, u.token_version, p.role FROM users u LEFT JOIN profiles p ON p.id = u.id WHERE u.id = ?')
    .bind(claims.sub).first();
  if (!row || (row.token_version || 0) !== claims.v) return null;
  return { id: row.id, email: row.email, role: row.role || 'client', token_version: row.token_version || 0 };
}

async function limited(db, key, max) {
  const win = new Date().toISOString().slice(0, 13);
  const row = await db.prepare(`INSERT INTO api_rate_limits (user_id, endpoint, window_start, request_count) VALUES (?, ?, ?, 1)
    ON CONFLICT (user_id, endpoint, window_start) DO UPDATE SET request_count = request_count + 1 RETURNING request_count`)
    .bind('auth', key, win).first();
  return row.request_count > max;
}

function adminEmails(env) {
  return String(env.TAXTALK_ADMIN_EMAILS || '').split(/[,\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
}

// ── Email (free tiers: Resend 3,000/month, or Brevo 300/day) ──────────────────
async function sendEmail(env, url, { to, subject, text, html }) {
  const from = env.TAXTALK_EMAIL_FROM || `no-reply@${url.hostname}`;
  const name = 'TaxTalk, RB Shah & Associates';
  const fail = () => new AuthError('We could not send the reset email just now. Please try again later or contact RB Shah & Associates.', 502);
  let res;
  try {
    if (env.RESEND_API_KEY) {
      res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: `${name} <${from}>`, to: [to], subject, text, html }),
      });
    } else {
      res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ sender: { email: from, name }, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
      });
    }
  } catch (e) {
    console.error('reset email failed', e && e.message);
    throw fail();
  }
  if (!res.ok) {
    console.error('reset email failed', res.status, (await res.text()).slice(0, 300));
    throw fail();
  }
}

// ── Endpoints ────────────────────────────────────────────────────────────────
export async function handleAuth(action, request, env, db, url) {
  let body = {};
  try { body = await request.json(); } catch {}
  const ip = request.headers.get('CF-Connecting-IP') || 'local';

  if (action === 'signup') {
    const email = normEmail(body.email);
    checkPassword(body.password);
    if (await limited(db, `signup:${ip}`, 20)) throw new AuthError('Too many sign-ups from this network. Please try again later.', 429);
    if (await db.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) throw new AuthError('User already registered');
    const id = crypto.randomUUID();
    const role = adminEmails(env).includes(email) ? 'ca_admin' : 'client';
    await db.batch([
      db.prepare('INSERT INTO users (id, email, password_hash, last_sign_in_at) VALUES (?, ?, ?, ?)').bind(id, email, await hashPassword(body.password), new Date().toISOString()),
      db.prepare('INSERT INTO profiles (id, email, role) VALUES (?, ?, ?)').bind(id, email, role),
      db.prepare("INSERT INTO audit_log (user_id, action, detail) VALUES (?, 'sign_up', '{}')").bind(id),
    ]);
    return { session: await issue(env, { id, email, token_version: 0 }) };
  }

  if (action === 'login') {
    const email = normEmail(body.email);
    if (await limited(db, `login:${email}`, 10) || await limited(db, `login-ip:${ip}`, 60)) {
      throw new AuthError('Too many sign-in attempts. Please wait an hour or reset your password.', 429);
    }
    const user = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (!user || !(await verifyPassword(String(body.password || ''), user.password_hash))) throw new AuthError('Invalid login credentials');
    await db.prepare('UPDATE users SET last_sign_in_at = ? WHERE id = ?').bind(new Date().toISOString(), user.id).run();
    return { session: await issue(env, user) };
  }

  if (action === 'reset-request') {
    const email = normEmail(body.email);
    if (await limited(db, `reset:${email}`, 5)) return { ok: true };
    const user = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (!user) return { ok: true }; // never reveal whether an account exists
    if (!env.RESEND_API_KEY && !env.BREVO_API_KEY) throw new AuthError('Password reset by email is not set up yet. Please contact RB Shah & Associates to reset it.', 503);
    const token = b64u(crypto.getRandomValues(new Uint8Array(32)));
    const expires = new Date(Date.now() + RESET_MINUTES * 60000).toISOString();
    await db.prepare('UPDATE users SET reset_token_hash = ?, reset_expires_at = ? WHERE id = ?').bind(await sha256(token), expires, user.id).run();
    let target = `${url.origin}/taxtalk/app/reset-password`;
    try { const r = new URL(body.redirectTo); if (r.origin === url.origin) target = r.origin + r.pathname; } catch {}
    const link = `${target}#reset_token=${token}`;
    await sendEmail(env, url, {
      to: email,
      subject: 'Reset your TaxTalk password',
      text: `Someone asked to reset the password for your TaxTalk account.\n\nOpen this link within ${RESET_MINUTES} minutes to choose a new password:\n${link}\n\nIf this wasn't you, you can ignore this email.`,
      html: `<p>Someone asked to reset the password for your TaxTalk account.</p><p><a href="${link}">Choose a new password</a> (the link works for ${RESET_MINUTES} minutes).</p><p>If this wasn't you, you can ignore this email.</p>`,
    });
    return { ok: true };
  }

  if (action === 'reset') {
    // Exchanges a one-time reset token for a session; the app then asks for the new password.
    const hash = await sha256(String(body.token || ''));
    const user = await db.prepare('SELECT * FROM users WHERE reset_token_hash = ?').bind(hash).first();
    if (!user || !user.reset_expires_at || user.reset_expires_at < new Date().toISOString()) throw new AuthError('This reset link has expired. Please ask for a new one.');
    await db.prepare('UPDATE users SET reset_token_hash = NULL, reset_expires_at = NULL WHERE id = ?').bind(user.id).run();
    return { session: await issue(env, user), recovery: true };
  }

  // Everything below needs a signed-in user.
  const me = await userFromRequest(request, env, db);
  if (!me) throw new AuthError('Not signed in', 401);

  if (action === 'session') {
    return { session: await issue(env, me) }; // sliding renewal
  }
  if (action === 'logout') {
    if (body.scope === 'global') await db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').bind(me.id).run();
    return { ok: true };
  }
  if (action === 'password') {
    checkPassword(body.password);
    const v = me.token_version + 1;
    await db.batch([
      db.prepare('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?').bind(await hashPassword(body.password), v, me.id),
      db.prepare("INSERT INTO audit_log (user_id, action, detail) VALUES (?, 'password_changed', '{}')").bind(me.id),
    ]);
    return { session: await issue(env, { ...me, token_version: v }) };
  }
  throw new AuthError('Not found', 404);
}
