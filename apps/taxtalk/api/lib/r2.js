// api/lib/r2.js — TaxTalk documents in Cloudflare R2, through the worker's own
// R2 binding (TAXTALK_DOCS → bucket taxtalk-documents). No R2 access keys.
//
// The browser still uses the old two-step flow (ask for an upload URL, then PUT
// the file to it), but the "presigned" URLs are now short-lived links on this
// site, signed with TAXTALK_AUTH_SECRET and served by the worker:
//   PUT /taxtalk/api/file?key=...&exp=...&sig=...   store a file
//   GET /taxtalk/api/file?key=...&exp=...&sig=...   read a file

import { hmac } from '../../server/auth.js';

const env = () => {
  const e = globalThis.__TAXTALK_ENV;
  if (!e || !e.TAXTALK_DOCS) throw new Error('Document storage is not set up (TAXTALK_DOCS R2 binding is missing).');
  return e;
};

async function signedPath(method, key, expiresInSeconds) {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const sig = await hmac(env(), `${method}|${key}|${exp}`);
  return `/taxtalk/api/file?key=${encodeURIComponent(key)}&exp=${exp}&sig=${sig}`;
}

// Short-lived link the browser PUTs the file to.
export async function getPresignedUploadUrl(key, _contentType, expiresInSeconds = 300) {
  return signedPath('PUT', key, expiresInSeconds);
}

// Short-lived link to view a stored file.
export async function getPresignedUrl(key, expiresInSeconds = 300) {
  return signedPath('GET', key, expiresInSeconds);
}

// Reads a stored file on the server. Returns a fetch-like response.
export async function readObject(key) {
  const obj = await env().TAXTALK_DOCS.get(key);
  if (!obj) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
  return { ok: true, status: 200, arrayBuffer: () => obj.arrayBuffer() };
}

export async function objectExists(key) {
  return !!(await env().TAXTALK_DOCS.head(key));
}

export async function deleteFromR2(key) {
  await env().TAXTALK_DOCS.delete(key);
}

// Serves PUT/GET /taxtalk/api/file for the signed links above.
const TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel' };
const MAX_BYTES = 10 * 1024 * 1024;

export async function serveFile(request, url) {
  const key = url.searchParams.get('key') || '';
  const exp = Number(url.searchParams.get('exp') || 0);
  const sig = url.searchParams.get('sig') || '';
  const method = request.method === 'PUT' ? 'PUT' : 'GET';
  if (!key.startsWith('tax-documents/') || !exp || exp < Date.now() / 1000) return new Response('Link expired', { status: 403 });
  if ((await hmac(env(), `${method}|${key}|${exp}`)) !== sig) return new Response('Forbidden', { status: 403 });
  const ext = (key.split('.').pop() || '').toLowerCase();
  const type = TYPES[ext] || 'application/octet-stream';
  if (method === 'PUT') {
    const len = Number(request.headers.get('Content-Length') || 0);
    if (len > MAX_BYTES) return new Response('File too large — maximum 10MB', { status: 413 });
    const buf = await request.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) return new Response('File must be under 10MB', { status: 413 });
    await env().TAXTALK_DOCS.put(key, buf, { httpMetadata: { contentType: type } });
    return new Response(null, { status: 200 });
  }
  const obj = await env().TAXTALK_DOCS.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, { headers: {
    'Content-Type': type, 'Content-Disposition': 'inline', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}

// Build the object key for a document (unchanged).
export function buildDocKey(userId, returnId, docType, originalName) {
  const ext        = (originalName.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
  const safeUser   = userId.replace(/[^a-zA-Z0-9-]/g, '');
  const safeReturn = returnId.replace(/[^a-zA-Z0-9-]/g, '');
  const safeType   = docType.replace(/[^a-zA-Z0-9_]/g, '');
  return `tax-documents/${safeUser}/${safeReturn}/${safeType}_${Date.now()}.${ext}`;
}
