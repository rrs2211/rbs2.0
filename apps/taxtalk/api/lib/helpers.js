// api/lib/helpers.js — shared pieces for the API handlers, now on Cloudflare:
// the database is D1 (server/db.js) and sign-in is the worker's own (server/auth.js).
// The handlers keep their Vercel-era names (getSupabaseAdmin, getAuthUser) so
// their code did not have to change.

import { QueryBuilder } from '../../server/query-builder.js';
import { execute } from '../../server/db.js';
import { userFromRequest } from '../../server/auth.js';

const env = () => globalThis.__TAXTALK_ENV;

// Server-side database client with full access (like the Supabase service role).
export function getSupabaseAdmin() {
  const db = env().TAXTALK_DB;
  return { from: (table) => new QueryBuilder(table, (q) => execute(db, q, { admin: true })) };
}

// Same-origin app: CORS is only needed for local development.
export function setCORSHeaders(req, res) {
  const origin = req.headers.origin;
  const allowed = process.env.ALLOWED_ORIGIN;
  const devOrigins = ['http://localhost:5173', 'http://localhost:8787', 'http://127.0.0.1:5173'];
  if (origin && (origin === allowed || devOrigins.includes(origin))) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

// Returns { id, email, role } for the signed-in caller, or null.
export async function getAuthUser(req) {
  return userFromRequest(req.request, env(), env().TAXTALK_DB);
}

// Requests per user per endpoint per clock hour, counted in D1.
export async function checkRateLimit(userId, endpoint, maxPerHour = 20) {
  try {
    const win = new Date().toISOString().slice(0, 13);
    const row = await env().TAXTALK_DB.prepare(`INSERT INTO api_rate_limits (user_id, endpoint, window_start, request_count) VALUES (?, ?, ?, 1)
      ON CONFLICT (user_id, endpoint, window_start) DO UPDATE SET request_count = request_count + 1 RETURNING request_count`)
      .bind(userId, endpoint, win).first();
    return row.request_count <= maxPerHour;
  } catch (e) {
    console.warn('rate limit check failed', e && e.message);
    return true;
  }
}

export function handleOptions(req, res) {
  if (req.method === 'OPTIONS') {
    setCORSHeaders(req, res);
    res.status(204).end();
    return true;
  }
  return false;
}

// ── Base64 for document bytes (works on Node and on Cloudflare Workers) ───────
export function toBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
