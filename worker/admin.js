// Admin panel: login, and the API behind /admin/ for enquiries, visitors, prices, blog posts and services.
//
// Set up once in Cloudflare (Workers & Pages > rbs2-0 > Settings > Variables and secrets):
//   ADMIN_PASSWORD   secret, the admin login password (changing it signs everyone out)
// Content is stored in the KV namespace bound as CONTENT (see wrangler.jsonc).

import { json, esc, hmac, timingSafeEqual, getJSONFresh, asset } from "./util.js";
import { trackAdmin } from "./track.js";
import { sanitize, SLUG_RE, CATS, HELP_LINKS } from "./blog.js";

const COOKIE = "rbs_admin";
const SESSION_HOURS = 12;
const MAX_FAILS = 8; // failed logins per IP per 15 minutes
const MAX_IMAGE = 3 * 1024 * 1024;
const IMAGE_TYPES = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

function cookie(request, name) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : "";
}

export async function isAuthed(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const [exp, sig] = cookie(request, COOKIE).split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return timingSafeEqual(await hmac(env.ADMIN_PASSWORD + "|session", exp), sig);
}

// ---------- Pages ----------

const SEC_HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
};

export async function adminPage(request, env, url) {
  if (url.pathname === "/admin") return Response.redirect(url.origin + "/admin/", 302);
  const authed = await isAuthed(request, env);
  if (url.pathname === "/admin/") {
    if (!authed) return loginPage(env);
    const res = await asset(env, url, "/admin/");
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(SEC_HEADERS)) h.set(k, v);
    h.delete("etag");
    return new Response(res.body, { status: res.status, headers: h });
  }
  if (!authed) return new Response("Please sign in at /admin/", { status: 401, headers: SEC_HEADERS });
  const res = await env.ASSETS.fetch(request);
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(SEC_HEADERS)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}

function loginPage(env) {
  const ready = env.ADMIN_PASSWORD && env.CONTENT;
  const note = ready ? "" : `<p class="warn">The admin panel is not set up yet. Add the <code>ADMIN_PASSWORD</code> secret to the rbs2-0 worker in Cloudflare${env.CONTENT ? "" : " and the CONTENT KV binding"}, then reload this page.</p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Admin sign in | RB Shah Group</title><link rel="icon" href="/favicon.ico"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F3F6F2;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#13261A}.box{background:#fff;padding:32px;border-radius:14px;box-shadow:0 6px 30px rgba(0,0,0,.08);width:min(360px,90vw)}h1{font-size:1.3rem;margin:.4em 0 1em}label{display:block;font-weight:600}input{display:block;width:100%;box-sizing:border-box;margin:6px 0 16px;padding:10px 12px;border:1px solid #c9d3c9;border-radius:8px;font:inherit}button{width:100%;padding:11px;border:0;border-radius:8px;background:#1D7527;color:#fff;font:600 1rem system-ui,sans-serif;cursor:pointer}button:disabled{opacity:.5}#err{color:#b00020;min-height:1.5em}.warn{background:#fff4e0;padding:10px 12px;border-radius:8px;font-size:.9rem}</style></head>
<body><main class="box"><img src="/assets/brand/rb-mark-light.png" width="68" height="56" alt=""><h1>RB Shah admin</h1>${note}
<form id="f"><label>Password<input type="password" id="pw" autocomplete="current-password" required autofocus></label><button ${ready ? "" : "disabled"}>Sign in</button><p id="err" role="alert"></p></form></main>
<script>
document.getElementById('f').addEventListener('submit', async function (e) {
  e.preventDefault();
  var err = document.getElementById('err'); err.textContent = '';
  var r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-RBS-Admin': '1' }, body: JSON.stringify({ password: document.getElementById('pw').value }) });
  var j = await r.json().catch(function () { return {}; });
  if (r.ok) location.reload(); else err.textContent = j.message || 'Sign in failed';
});
</script></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", ...SEC_HEADERS } });
}

// ---------- API ----------

export async function adminApi(request, env, url) {
  const path = url.pathname.slice("/api/admin".length);
  const m = request.method;
  // Every call must come from the admin page itself: a custom header cannot be sent cross-site without CORS.
  if (request.headers.get("X-RBS-Admin") !== "1") return json({ success: false, message: "Forbidden" }, 403);
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== url.host) return json({ success: false, message: "Forbidden" }, 403);
  if (!env.ADMIN_PASSWORD || !env.CONTENT) return json({ success: false, message: "Admin is not set up" }, 503);

  if (path === "/login" && m === "POST") return login(request, env);
  if (path === "/logout" && m === "POST") {
    return json({ success: true }, 200, { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });
  }
  if (!(await isAuthed(request, env))) return json({ success: false, message: "Please sign in again" }, 401);

  if (path === "/meta" && m === "GET") return json({ success: true, cats: Object.keys(CATS), helpLinks: Object.fromEntries(Object.entries(HELP_LINKS).map(([k, v]) => [k, v[1]])) });
  if (path === "/visitors" || path.startsWith("/enquiries")) {
    try { return await trackAdmin(request, env, url, path); }
    catch (e) { console.error("track admin failed", path, e && e.stack); return json({ success: false, message: "The database did not answer. Please try again." }, 500); }
  }
  if (path === "/prices") {
    if (m === "GET") return json({ success: true, prices: await getJSONFresh(env, "prices", {}) });
    if (m === "PUT") return savePrices(request, env);
  }
  if (path === "/services") {
    if (m === "GET") return json({ success: true, services: await getJSONFresh(env, "services") });
    if (m === "PUT") return saveServices(request, env);
    if (m === "DELETE") { await env.CONTENT.delete("services"); return json({ success: true }); }
  }
  if (path === "/posts" && m === "GET") return json({ success: true, posts: await getJSONFresh(env, "posts", []) });
  const pm = path.match(/^\/posts\/([a-z0-9-]+)$/);
  if (pm) {
    const slug = pm[1];
    if (m === "GET") {
      const post = await env.CONTENT.get(`post:${slug}`, { type: "json" });
      return post ? json({ success: true, post }) : json({ success: false, message: "Not found" }, 404);
    }
    if (m === "PUT") return savePost(request, env, url, slug);
    if (m === "DELETE") return deletePost(env, slug);
  }
  if (path === "/media" && m === "POST") return uploadMedia(request, env);
  return json({ success: false, message: "Not found" }, 404);
}

async function login(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const rlKey = `rl:${ip}`;
  const fails = Number((await env.CONTENT.get(rlKey)) || 0);
  if (fails >= MAX_FAILS) return json({ success: false, message: "Too many attempts. Try again in 15 minutes." }, 429);
  let body;
  try { body = await request.json(); } catch { return json({ success: false, message: "Bad request" }, 400); }
  const given = String(body.password || "");
  // Compare digests so the comparison takes the same time whatever the input length.
  const ok = timingSafeEqual(await hmac("rbs-login", given), await hmac("rbs-login", env.ADMIN_PASSWORD));
  if (!ok) {
    await env.CONTENT.put(rlKey, String(fails + 1), { expirationTtl: 900 });
    return json({ success: false, message: "Wrong password" }, 401);
  }
  const exp = String(Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600);
  const sig = await hmac(env.ADMIN_PASSWORD + "|session", exp);
  return json({ success: true }, 200, {
    "Set-Cookie": `${COOKIE}=${exp}.${sig}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}`,
  });
}

const str = (v, max) => String(v ?? "").trim().slice(0, max);

async function savePrices(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ success: false, message: "Bad request" }, 400); }
  const out = {};
  for (const [k, v] of Object.entries((body && body.usQuote) || {})) {
    if (!/^[a-z0-9_]{1,30}$/i.test(k) || !Array.isArray(v) || v.length !== 2) continue;
    const lo = Number(v[0]), hi = Number(v[1]);
    if (!isFinite(lo) || !isFinite(hi) || lo < 0 || hi > 1e6) return json({ success: false, message: `Check the amounts for ${k}` }, 400);
    if (hi < lo) return json({ success: false, message: `The high figure is below the low one for ${k}` }, 400);
    out[k] = [Math.round(lo), Math.round(hi)];
  }
  const prices = { usQuote: out, updated: new Date().toISOString() };
  await env.CONTENT.put("prices", JSON.stringify(prices));
  return json({ success: true, prices });
}

function cleanHref(v) {
  v = str(v, 300);
  if (!v) return "";
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v;
  if (/^[a-z0-9][a-z0-9\-/#]*$/i.test(v)) return v; // a page on this site, e.g. taxtalk or us#faq
  return "";
}

async function saveServices(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ success: false, message: "Bad request" }, 400); }
  const sections = [];
  for (const s of (body && body.sections) || []) {
    if (!/^[a-z0-9-]{1,40}$/.test(s.id || "")) continue;
    const groups = [];
    for (const g of s.groups || []) {
      const title = str(g.title, 120);
      if (!title) return json({ success: false, message: "Every group needs a heading" }, 400);
      const items = [];
      for (const it of g.items || []) {
        const name = str(it.name, 120);
        if (!name) continue;
        items.push({ name, desc: str(it.desc, 400), href: cleanHref(it.href) });
      }
      groups.push({ title, sub: str(g.sub, 300), open: !!g.open, items });
    }
    sections.push({ id: s.id, title: str(s.title, 120), groups });
  }
  if (!sections.length) return json({ success: false, message: "Nothing to save" }, 400);
  const data = { sections, updated: new Date().toISOString() };
  await env.CONTENT.put("services", JSON.stringify(data));
  return json({ success: true, services: data });
}

async function savePost(request, env, url, slug) {
  if (!SLUG_RE.test(slug) || slug.length > 90) return json({ success: false, message: "The web address may only use a-z, 0-9 and hyphens" }, 400);
  let b;
  try { b = await request.json(); } catch { return json({ success: false, message: "Bad request" }, 400); }
  const index = await getJSONFresh(env, "posts", []);
  const existing = index.find((p) => p.slug === slug);
  if (!existing) {
    const clash = await asset(env, url, `/insights/${slug}`);
    if (clash.status === 200) return json({ success: false, message: "A post with this web address already exists on the site. Pick another." }, 409);
  }
  const title = str(b.title, 200);
  const desc = str(b.desc, 400);
  if (!title) return json({ success: false, message: "Add a title" }, 400);
  if (!desc) return json({ success: false, message: "Add a short summary" }, 400);
  if (!CATS[b.tag]) return json({ success: false, message: "Pick a category" }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || "")) return json({ success: false, message: "Pick a publish date" }, 400);
  if (String(b.body || "").length > 300000) return json({ success: false, message: "The post is too long" }, 400);
  const body = await sanitize(b.body);
  if (!body.replace(/<[^>]+>/g, "").trim()) return json({ success: false, message: "Write the post first" }, 400);
  const image = b.image && (/^\/media\/[\w.\-]+$/.test(b.image) || /^https:\/\/[^\s"'<>]+$/i.test(b.image)) ? b.image : "";
  const lines = (a, n, max) => (Array.isArray(a) ? a : []).map((x) => str(x, max)).filter(Boolean).slice(0, n);
  const now = new Date().toISOString();
  const post = {
    slug, title, desc, tag: b.tag, date: b.date,
    status: b.status === "published" ? "published" : "draft",
    image, short: str(b.short, 120), stat: str(b.stat, 14), statlabel: str(b.statlabel, 80),
    keypoints: lines(b.keypoints, 10, 400),
    body,
    help: lines(b.help, 8, 300),
    helplink: HELP_LINKS[b.helplink] ? b.helplink : "consulting",
    faq: (Array.isArray(b.faq) ? b.faq : []).map((f) => ({ q: str(f && f.q, 300), a: str(f && f.a, 1500) })).filter((f) => f.q && f.a).slice(0, 12),
    sources: (Array.isArray(b.sources) ? b.sources : []).map((s) => ({ label: str(s && s.label, 200), url: str(s && s.url, 500) })).filter((s) => /^https?:\/\//i.test(s.url)).slice(0, 12),
    created: (existing && existing.created) || now,
    updated: now,
  };
  await env.CONTENT.put(`post:${slug}`, JSON.stringify(post));
  const entry = { slug, title, desc, tag: post.tag, date: post.date, status: post.status, image, created: post.created, updated: now };
  const next = index.filter((p) => p.slug !== slug);
  next.push(entry);
  await env.CONTENT.put("posts", JSON.stringify(next));
  return json({ success: true, post });
}

async function deletePost(env, slug) {
  const index = await getJSONFresh(env, "posts", []);
  await env.CONTENT.put("posts", JSON.stringify(index.filter((p) => p.slug !== slug)));
  await env.CONTENT.delete(`post:${slug}`);
  return json({ success: true });
}

function sniff(b) {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "gif";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "webp";
  return "";
}

async function uploadMedia(request, env) {
  let form;
  try { form = await request.formData(); } catch { return json({ success: false, message: "Bad upload" }, 400); }
  const file = form.get("file");
  if (!file || typeof file === "string") return json({ success: false, message: "No file attached" }, 400);
  if (file.size > MAX_IMAGE) return json({ success: false, message: "Images must be under 3 MB" }, 413);
  const buf = await file.arrayBuffer();
  const ext = sniff(new Uint8Array(buf.slice(0, 12)));
  if (!ext) return json({ success: false, message: "Use a PNG, JPG, WebP or GIF image" }, 415);
  const name = `${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await env.CONTENT.put(`media:${name}`, buf, { metadata: { type: IMAGE_TYPES[ext], original: esc(str(file.name, 100)) } });
  return json({ success: true, url: `/media/${name}` });
}
