// Phone and desktop notifications for the One RB Shah app (Web Push).
//   GET  /api/push/key          public key the browser needs to subscribe
//   POST /api/push/subscribe    save this device for the signed-in staff member
//   POST /api/push/unsubscribe  forget this device
//   POST /api/push/send         send notifications to staff members' devices
// Callers prove who they are with their TaskHub (Firebase) sign-in token. The token is checked here and
// the person's TaskHub user record must be active and not a client's. TaskHub is also opened on other
// addresses, so other origins may call this; there are no cookies, only the token.
// Devices are kept in two tables of the TAXTALK_DB database, created on first use. The signing key pair is
// made once and kept there too, so there is nothing to set up. Deleting it signs every device out of alerts.

import { json } from "./util.js";

const PROJECT = "rbtasks-6a1bc";
const DATABASE = "https://rbtasks-6a1bc-default-rtdb.asia-southeast1.firebasedatabase.app";
const JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
// Only the browsers' own push services, so a made-up subscription can't make this worker call other sites.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com))$/;
const MAX_ITEMS = 10; // notifications per call
const MAX_SENDS = 25; // devices per call, inside the free plan's limit on outgoing requests
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };

const enc = new TextEncoder();
const reply = (body, status = 200) => json(body, status, CORS);
const cut = (s, n) => String(s ?? "").slice(0, n);

export function b64(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64(s) {
  return Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
function join(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function push(request, env, ctx, url) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const db = env.TAXTALK_DB;
  if (!db) return reply({ error: "Notifications are not set up" }, 503);
  const action = url.pathname.slice("/api/push/".length);
  await tables(db);

  if (action === "key" && request.method === "GET") return reply({ key: (await keys(db)).pub });
  if (request.method !== "POST") return reply({ error: "Not found" }, 404);

  let body;
  try { body = await request.json(); } catch { return reply({ error: "Bad request" }, 400); }

  // The endpoint is a long secret address known only to the device, so it is enough to remove it.
  if (action === "unsubscribe") {
    await db.prepare("DELETE FROM push_devices WHERE endpoint = ?").bind(cut(body.endpoint, 1000)).run();
    return reply({ ok: true });
  }

  const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  const me = await staff(token, cut(body.userId, 100));
  if (!me) return reply({ error: "Please sign in again" }, 401);

  if (action === "subscribe") {
    const s = body.subscription || {}, k = s.keys || {};
    if (!goodSubscription(s.endpoint, k)) return reply({ error: "Bad subscription" }, 400);
    await db.prepare("INSERT OR REPLACE INTO push_devices (endpoint, user_id, p256dh, auth, saved_at) VALUES (?, ?, ?, ?, ?)")
      .bind(s.endpoint, me.id, k.p256dh, k.auth, new Date().toISOString()).run();
    return reply({ ok: true });
  }
  if (action === "send") {
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, MAX_ITEMS).filter((i) => i && i.to && i.title);
    return reply({ ok: true, sent: await send(db, items) });
  }
  return reply({ error: "Not found" }, 404);
}

let ready;
function tables(db) {
  ready ||= db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS push_devices (endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, saved_at TEXT NOT NULL)"),
    db.prepare("CREATE INDEX IF NOT EXISTS push_devices_user ON push_devices (user_id)"),
    db.prepare("CREATE TABLE IF NOT EXISTS push_keys (id INTEGER PRIMARY KEY CHECK (id = 1), pub TEXT NOT NULL, jwk TEXT NOT NULL)"),
  ]).catch((e) => { ready = null; throw e; });
  return ready;
}

let keyPair;
async function keys(db) {
  if (keyPair) return keyPair;
  let row = await db.prepare("SELECT pub, jwk FROM push_keys WHERE id = 1").first();
  if (!row) {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const pub = b64(await crypto.subtle.exportKey("raw", pair.publicKey));
    const jwk = JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey));
    // Two first visitors at once: the first pair saved wins, and both read that one back.
    await db.prepare("INSERT OR IGNORE INTO push_keys (id, pub, jwk) VALUES (1, ?, ?)").bind(pub, jwk).run();
    row = await db.prepare("SELECT pub, jwk FROM push_keys WHERE id = 1").first();
  }
  const key = await crypto.subtle.importKey("jwk", JSON.parse(row.jwk), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return (keyPair = { pub: row.pub, key });
}

function goodSubscription(endpoint, k) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && endpoint.length <= 1000 && PUSH_HOSTS.test(u.hostname)
      && unb64(k.p256dh).length === 65 && unb64(k.auth).length === 16;
  } catch { return false; }
}

// ── Who is calling ──
let jwks = { at: 0, keys: [] };
export async function verifyToken(token) {
  try {
    const [h, p, s] = token.split(".");
    const head = JSON.parse(new TextDecoder().decode(unb64(h))), claims = JSON.parse(new TextDecoder().decode(unb64(p)));
    const now = Date.now() / 1000;
    if (head.alg !== "RS256" || claims.aud !== PROJECT || claims.iss !== `https://securetoken.google.com/${PROJECT}`) return null;
    if (!claims.sub || !claims.email || !(claims.exp > now) || !(claims.iat <= now + 60)) return null;
    if (Date.now() - jwks.at > 3600e3 || !jwks.keys.some((k) => k.kid === head.kid)) {
      const res = await fetch(JWKS);
      if (!res.ok) return null;
      jwks = { at: Date.now(), keys: (await res.json()).keys || [] };
    }
    const jwk = jwks.keys.find((k) => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64(s), enc.encode(`${h}.${p}`))) ? claims : null;
  } catch { return null; }
}

// Reads the caller's own TaskHub user record with the caller's own token, so TaskHub's database rules apply.
async function staff(token, userId) {
  if (!/^[\w-]+$/.test(userId)) return null;
  const claims = await verifyToken(token);
  if (!claims) return null;
  const res = await fetch(`${DATABASE}/users/${userId}.json?auth=${encodeURIComponent(token)}`);
  if (!res.ok) return null;
  const u = await res.json();
  if (!u || String(u.email || "").toLowerCase() !== claims.email.toLowerCase()) return null;
  return u.active !== false && u.role && u.role !== "client" ? { id: userId } : null;
}

// ── Sending ──
async function send(db, items) {
  const users = [...new Set(items.map((i) => String(i.to)))];
  if (!users.length) return 0;
  const { results } = await db.prepare(`SELECT * FROM push_devices WHERE user_id IN (${users.map(() => "?").join(",")})`).bind(...users).all();
  const jobs = [];
  for (const i of items) for (const d of results) if (d.user_id === String(i.to)) jobs.push({ i, d });
  if (!jobs.length) return 0;
  const vapid = await keys(db);
  const signed = {};
  const done = await Promise.all(jobs.slice(0, MAX_SENDS).map(async ({ i, d }) => {
    try {
      const origin = new URL(d.endpoint).origin;
      const auth = await (signed[origin] ||= vapidHeader(origin, vapid));
      const task = /^[\w-]{1,100}$/.test(i.taskId || "") ? i.taskId : "";
      const data = JSON.stringify({ title: cut(i.title, 150), body: cut(i.body, 300), task });
      const res = await fetch(d.endpoint, {
        method: "POST",
        headers: { Authorization: auth, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" },
        body: await encrypt(enc.encode(data), d.p256dh, d.auth),
      });
      // The app was removed or notifications were turned off on that device.
      if (res.status === 404 || res.status === 410) await db.prepare("DELETE FROM push_devices WHERE endpoint = ?").bind(d.endpoint).run();
      else if (!res.ok) console.error("push refused", origin, res.status);
      return res.ok;
    } catch (e) { console.error("push failed", e && e.message); return false; }
  }));
  return done.filter(Boolean).length;
}

async function vapidHeader(aud, { pub, key }) {
  const part = (o) => b64(enc.encode(JSON.stringify(o)));
  const text = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://rbshah.co.in" })}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(text));
  return `vapid t=${text}.${b64(sig)}, k=${pub}`;
}

// Message encryption for Web Push (RFC 8291, aes128gcm).
export async function encrypt(data, p256dh, auth) {
  const theirs = unb64(p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
  const curve = { name: "ECDH", namedCurve: "P-256" };
  const pair = await crypto.subtle.generateKey(curve, true, ["deriveBits"]);
  const ours = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, curve, false, []) }, pair.privateKey, 256);
  const hkdf = async (ikm, s, info, len) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: s, info },
    await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), len * 8));
  const ikm = await hkdf(shared, unb64(auth), join(enc.encode("WebPush: info\0"), theirs, ours), 32);
  const cek = await hkdf(ikm, salt, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(ikm, salt, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, join(data, new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), ours, sealed); // salt, record size 4096, key length, key, message
}
