// api/worker-entry.js — runs the Vercel-style handlers in this folder on the
// rbshah.co.in Cloudflare worker. `npm run build:api` bundles this file, with
// supabase-js and aws4fetch, into ../../worker/taxtalk-api.js.
//
// Each handler keeps its Vercel signature, handler(req, res); the small adapter
// below turns a Workers Request into that shape and the result back into a Response.

import extract from './extract.js';
import extractCg from './extract-cg.js';
import chat from './chat.js';
import chatParse from './chat-parse.js';
import uploadUrl from './upload-url.js';
import registerUpload from './register-upload.js';
import docUrl from './doc-url.js';

const ROUTES = {
  'extract': extract,
  'extract-cg': extractCg,
  'chat': chat,
  'chat-parse': chatParse,
  'upload-url': uploadUrl,
  'register-upload': registerUpload,
  'doc-url': docUrl,
};

// Worker settings the handlers read through process.env.
const KEYS = [
  'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'ANTHROPIC_API_KEY',
  'CLOUDFLARE_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'ALLOWED_ORIGIN',
];

export async function handleTaxTalkApi(request, env, name, origin) {
  const handler = ROUTES[name];
  if (!handler) return Response.json({ message: 'Not found' }, { status: 404 });

  globalThis.process = globalThis.process || { env: {} };
  globalThis.process.env = globalThis.process.env || {};
  for (const k of KEYS) if (typeof env[k] === 'string') globalThis.process.env[k] = env[k];
  if (!globalThis.process.env.ALLOWED_ORIGIN) globalThis.process.env.ALLOWED_ORIGIN = origin;

  const headers = {};
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  let body;
  if (request.method === 'POST') {
    const text = await request.text();
    try { body = text ? JSON.parse(text) : {}; } catch { return Response.json({ message: 'Invalid JSON' }, { status: 400 }); }
  }
  const req = { method: request.method, headers, body, query: Object.fromEntries(new URL(request.url).searchParams) };

  let done;
  const finished = new Promise((r) => { done = r; });
  const res = {
    statusCode: 200,
    _headers: new Headers({ 'Cache-Control': 'no-store, no-cache, must-revalidate, private' }),
    _body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(k, v) { if (v !== '' && v != null) this._headers.set(k, String(v)); else this._headers.delete(k); return this; },
    getHeader(k) { return this._headers.get(k); },
    removeHeader(k) { this._headers.delete(k); },
    json(obj) { this._headers.set('Content-Type', 'application/json; charset=utf-8'); this._body = JSON.stringify(obj); done(); return this; },
    send(data) {
      if (data !== null && typeof data === 'object' && !(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) return this.json(data);
      this._body = data ?? null; done(); return this;
    },
    end(data) { if (data !== undefined) this._body = data; done(); return this; },
  };

  try {
    await Promise.race([handler(req, res), finished]);
  } catch (e) {
    console.error('taxtalk api', name, e && e.stack);
    if (!res._body) return Response.json({ message: 'Server error' }, { status: 500 });
  }
  const status = res.statusCode;
  const nullBody = status === 204 || status === 304;
  return new Response(nullBody ? null : (res._body ?? ''), { status, headers: res._headers });
}
