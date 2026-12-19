// api/worker-entry.js — TaxTalk's server side on the rbshah.co.in Cloudflare
// worker. `npm run build:api` bundles this file into ../../worker/taxtalk-api.js.
//
//   /taxtalk/api/auth/<action>   sign-in (server/auth.js)
//   /taxtalk/api/db              the app's database queries, with access rules (server/db.js)
//   /taxtalk/api/file            signed upload/view links for documents in R2 (api/lib/r2.js)
//   /taxtalk/api/<name>          the AI and document handlers below, in their original
//                                Vercel handler(req, res) form, run through a small adapter

import extract from './extract.js';
import extractCg from './extract-cg.js';
import chat from './chat.js';
import chatParse from './chat-parse.js';
import uploadUrl from './upload-url.js';
import registerUpload from './register-upload.js';
import docUrl from './doc-url.js';
import { handleAuth, AuthError, userFromRequest } from '../server/auth.js';
import { execute } from '../server/db.js';
import { serveFile } from './lib/r2.js';
import { ensureSchema } from '../server/schema.js';

const ROUTES = {
  'extract': extract,
  'extract-cg': extractCg,
  'chat': chat,
  'chat-parse': chatParse,
  'upload-url': uploadUrl,
  'register-upload': registerUpload,
  'doc-url': docUrl,
};

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' };
const json = (body, status = 200) => Response.json(body, { status, headers: NO_STORE });

// Worker settings the handlers read through process.env.
const KEYS = ['ANTHROPIC_API_KEY', 'ALLOWED_ORIGIN', 'TAXTALK_MODEL'];

export async function handleTaxTalkApi(request, env, name, origin) {
  globalThis.__TAXTALK_ENV = env;
  globalThis.process = globalThis.process || { env: {} };
  globalThis.process.env = globalThis.process.env || {};
  for (const k of KEYS) if (typeof env[k] === 'string') globalThis.process.env[k] = env[k];
  if (!globalThis.process.env.ALLOWED_ORIGIN) globalThis.process.env.ALLOWED_ORIGIN = origin;
  const url = new URL(request.url);

  try {
    await ensureSchema(env.TAXTALK_DB);
    if (name.startsWith('auth/')) {
      if (request.method !== 'POST') return json({ message: 'Method not allowed' }, 405);
      return json(await handleAuth(name.slice(5), request, env, env.TAXTALK_DB, url));
    }
    if (name === 'db') {
      if (request.method !== 'POST') return json({ message: 'Method not allowed' }, 405);
      const me = await userFromRequest(request, env, env.TAXTALK_DB);
      if (!me) return json({ message: 'Not signed in' }, 401);
      const q = await request.json();
      return json(await execute(env.TAXTALK_DB, q, { user: { id: me.id, email: me.email }, role: me.role }));
    }
    if (name === 'file') return await serveFile(request, url);
  } catch (e) {
    if (e instanceof AuthError) return json({ message: e.message }, e.status);
    console.error('taxtalk api', name, e && e.stack);
    return json({ message: 'Something went wrong. Please try again.' }, 500);
  }

  const handler = ROUTES[name];
  if (!handler) return json({ message: 'Not found' }, 404);

  const headers = {};
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  let body;
  if (request.method === 'POST') {
    const text = await request.text();
    try { body = text ? JSON.parse(text) : {}; } catch { return json({ message: 'Invalid JSON' }, 400); }
  }
  const req = { method: request.method, headers, body, query: Object.fromEntries(url.searchParams), request };

  let done;
  const finished = new Promise((r) => { done = r; });
  const res = {
    statusCode: 200,
    _headers: new Headers(NO_STORE),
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
    if (!res._body) return json({ message: 'Server error' }, 500);
  }
  const status = res.statusCode;
  const nullBody = status === 204 || status === 304;
  return new Response(nullBody ? null : (res._body ?? ''), { status, headers: res._headers });
}
