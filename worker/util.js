// Small helpers shared by the worker modules.

export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

export async function hmac(secret, data) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data)));
  return [...s].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Today's date in India (YYYY-MM-DD), used to release posts scheduled for a future date.
export function todayIST() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function longDate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// Fetch a static file from the site without the visitor's conditional headers,
// so the body is always there to rewrite.
export function asset(env, url, path) {
  return env.ASSETS.fetch(new Request(new URL(path, url.origin).toString()));
}

// Copy an asset response's headers onto rewritten HTML, dropping the ones that no longer match.
export function htmlResponse(body, from, extra = {}) {
  const h = new Headers(from ? from.headers : undefined);
  h.delete("etag");
  h.delete("content-length");
  h.set("Content-Type", "text/html; charset=utf-8");
  h.set("Cache-Control", "no-cache");
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return new Response(body, { status: from ? from.status : 200, headers: h });
}

// Read a JSON value from the content store. KV caches it at the edge for a minute.
export async function getJSON(env, key, fallback = null) {
  if (!env.CONTENT) return fallback;
  const v = await env.CONTENT.get(key, { type: "json", cacheTtl: 60 });
  return v ?? fallback;
}

export async function getJSONFresh(env, key, fallback = null) {
  if (!env.CONTENT) return fallback;
  const v = await env.CONTENT.get(key, { type: "json" });
  return v ?? fallback;
}
