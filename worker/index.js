// Serves the static site, plus:
//   POST /api/cv           store one PDF or Word file in R2, return a signed download link
//   GET  /api/cv/<key>     download a stored CV, only with a valid, unexpired signature
//   /admin/, /api/admin/*  the admin panel for prices, blog posts and services (worker/admin.js)
//   a few public pages that pick up admin changes: home, /insights, /insights/<post>,
//   /services, /us-tax-quote, /sitemap.xml and /media/<image> (worker/site.js)
//   /app/                  home screen of the One RB Shah app (app/index.html), with the same greeting as the home page
//   /api/push/*            notifications for the One RB Shah app (worker/push.js)
//   POST /api/hit, /api/enquiry  visitor counts and the enquiry list shown in the admin panel (worker/track.js)
//   POST /api/chat/*       RBGPT's answers and saved chats (worker/chat.js); scheduled() emails them each morning
//   GET /api/due-dates     the compliance calendar's dates for the iPhone app (worker/duedates.js)
//   /rbs/                  TaskHub, served live from github.com/rrs2211/rbstasks (worker/taskhub.js)
//   /assets/demos/*.mp4    demo videos with byte ranges, which Safari needs (worker/video.js)
//   /taxtalk/app/, /taxtalk/api/*  the TaxTalk app and its server functions (worker/taxtalk.js)
// Old addresses go to the page that replaced them, and any other page that does not exist goes to the
// home page (oldPage() and lostPage() below).
// Page requests on http:// or www. are sent to https://rbshah.co.in first (canonical() below).
// The CV link is sent to Web3Forms by the browser with the rest of the application,
// so the email to the office carries a private link instead of the file.

import { adminApi, adminPage, isAuthed } from "./admin.js";
import { json, hmac as sign, timingSafeEqual } from "./util.js";
import { taskhub } from "./taskhub.js";
import { taxtalk } from "./taxtalk.js";
import { push } from "./push.js";
import { chat, sendDigests } from "./chat.js";
import { dueDates } from "./duedates.js";
import { hit, enquiry } from "./track.js";
import { video } from "./video.js";
import { homePage, insightsPage, insightsChild, servicesPage, quotePage, sitemap, media } from "./site.js";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const LINK_DAYS = 180; // how long the emailed link keeps working
const TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const moved = canonical(request, url);
    if (moved) return Response.redirect(moved, 301);
    const old = oldPage(request, url);
    if (old) return Response.redirect(old, 301);
    return lostPage(request, url, await route(request, env, ctx, url));
  },
  // Cron in wrangler.jsonc: 9 am India time, then hourly until noon in case a send failed.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendDigests(env).catch((e) => console.error("chat email failed", e && e.message)));
  },
};

async function route(request, env, ctx, url) {
  if (url.pathname === "/api/cv" && request.method === "POST") return upload(request, env, url);
  if (url.pathname.startsWith("/api/cv/") && request.method === "GET") return download(env, url);
  if (url.pathname.startsWith("/api/admin/")) return adminApi(request, env, url);
  if (url.pathname.startsWith("/taxtalk/api/") || url.pathname === "/taxtalk/app" || url.pathname.startsWith("/taxtalk/app/")) {
    try { return await taxtalk(request, env, url); }
    catch (e) { console.error("taxtalk failed", url.pathname, e && e.stack); return env.ASSETS.fetch(request); }
  }
  if (url.pathname.startsWith("/api/push/")) {
    try { return await push(request, env, ctx, url); }
    catch (e) { console.error("push failed", url.pathname, e && e.stack); return json({ error: "Something went wrong" }, 500); }
  }
  if ((url.pathname === "/api/hit" || url.pathname === "/api/enquiry") && request.method === "POST") {
    try {
      // waitUntil: these are often sent as the visitor leaves, so finish saving even if the browser has gone.
      const saving = url.pathname === "/api/hit" ? hit(request, env, ctx, url) : enquiry(request, env, url);
      ctx.waitUntil(saving.catch(() => {}));
      return await saving;
    }
    catch (e) { console.error("tracking failed", url.pathname, e && e.stack); return json({ success: false }, 500); }
  }
  if (url.pathname.startsWith("/api/chat/")) return chat(request, env, ctx, url);
  if (url.pathname === "/api/due-dates" && request.method === "GET") {
    try { return await dueDates(request, env); }
    catch (e) { console.error("due dates failed", e && e.stack); return json({ error: "Something went wrong" }, 500); }
  }
  if (url.pathname.startsWith("/api/")) return json({ success: false, message: "Not found" }, 404);
  if (request.method !== "GET" && request.method !== "HEAD") return env.ASSETS.fetch(request);
  try {
    const p = url.pathname;
    if (p.startsWith("/assets/demos/") && p.endsWith(".mp4")) return await video(request, env);
    if (p === "/admin" || p.startsWith("/admin/")) return await adminPage(request, env, url);
    if (p.startsWith("/media/")) return await media(env, url);
    if (p === "/rbs" || p.startsWith("/rbs/")) return await taskhub(request, env, ctx, url);
    if (p === "/") return withGeo(env.CONTENT ? await homePage(request, env, url) : await env.ASSETS.fetch(request), request);
    if (p === "/app/") return withGeo(await env.ASSETS.fetch(request), request);
    if (!env.CONTENT) return env.ASSETS.fetch(request);
    if (p === "/insights") return await insightsPage(request, env, url);
    if (p.startsWith("/insights/")) return await insightsChild(request, env, url, await isAuthed(request, env));
    if (p === "/services") return await servicesPage(request, env, url);
    if (p === "/us-tax-quote") return await quotePage(request, env, url);
    if (p === "/sitemap.xml") return await sitemap(request, env, url);
  } catch (e) {
    // Never let an admin-content problem take a page down: fall back to the static file.
    console.error("page rewrite failed", url.pathname, e && e.stack);
  }
  return env.ASSETS.fetch(request);
}

const HOST = "rbshah.co.in";

// The one address for a page: https, without www. Returns where to send the visitor, or null when the
// address is already right. Preview (workers.dev) and local addresses are left alone.
// TaskHub and the TaxTalk app keep the host they were opened on, because browsers store sign-ins and
// saved settings per host; they are not in search results, so only https matters there.
export function canonical(request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (url.hostname !== HOST && url.hostname !== `www.${HOST}`) return null;
  if (url.pathname.startsWith("/.well-known/")) return null;
  const isApp = /^\/(rbs|taxtalk\/(app|api))(\/|$)/.test(url.pathname);
  const host = isApp ? url.hostname : HOST;
  // Cloudflare reports a TLS version on every secure connection. Trusting that too means an https
  // visitor can never be sent round in a loop.
  const secure = url.protocol === "https:" || Boolean(request.cf && request.cf.tlsVersion);
  if (secure && url.hostname === host) return null;
  return `https://${host}${url.pathname}${url.search}`;
}

// Addresses from the earlier website, which search engines and old links may still use.
const OLD_PAGES = {
  "/home": "/",
  "/contact-us": "/contact",
  "/contactus": "/contact",
  "/about-us": "/about",
  "/aboutus": "/about",
  "/our-team": "/about",
  "/our-services": "/services",
  "/blog": "/insights",
  "/blogs": "/insights",
  "/career": "/careers",
};

export function oldPage(request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const key = url.pathname.toLowerCase().replace(/\.html$/, "").replace(/\/+$/, "");
  const to = Object.hasOwn(OLD_PAGES, key) ? OLD_PAGES[key] : null;
  return to ? url.origin + to + url.search : null;
}

// A page that does not exist sends the visitor to the home page. Missing files (images, scripts, PDFs),
// form and app requests keep their 404, so nothing receives the home page in place of a file.
// 302, not 301: a browser must not remember it, because the address may become a real page later.
export function lostPage(request, url, res) {
  if (res.status !== 404 || (request.method !== "GET" && request.method !== "HEAD")) return res;
  const p = url.pathname;
  if (/^\/(api|admin|rbs|taxtalk\/(app|api)|assets|media|\.well-known)(\/|$)/.test(p)) return res;
  if (/\.[a-z0-9]{1,8}$/i.test(p) && !/\.html?$/i.test(p)) return res;
  return new Response(null, { status: 302, headers: { Location: `${url.origin}/`, "Cache-Control": "no-store" } });
}

// Home page greeting: put the visitor's state (India, e.g. "IN-GJ") or country ("US") on <html data-geo>,
// from Cloudflare's own request data. assets/home.js turns it into "Kem cho?", "Vanakkam!" and so on.
function withGeo(res, request) {
  const cf = request.cf || {};
  const type = res.headers.get("Content-Type") || "";
  if (!cf.country || !type.includes("text/html")) return res;
  const code = cf.country === "IN" && cf.regionCode ? `IN-${cf.regionCode}` : String(cf.country);
  if (!/^[A-Z0-9-]{2,8}$/.test(code)) return res;
  const out = new HTMLRewriter().on("html", { element(e) { e.setAttribute("data-geo", code); } }).transform(res);
  const h = new Headers(out.headers);
  h.set("Cache-Control", "private, no-cache");
  return new Response(out.body, { status: out.status, statusText: out.statusText, headers: h });
}

async function upload(request, env, url) {
  if (!env.CV_SECRET || !env.CVS) return json({ success: false, message: "CV upload is not set up yet" }, 503);
  // Only accept uploads posted from this site's own pages.
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== url.host) return json({ success: false, message: "Forbidden" }, 403);
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > MAX_BYTES + 64 * 1024) return json({ success: false, message: "The file is larger than 5 MB" }, 413);

  let form;
  try { form = await request.formData(); } catch { return json({ success: false, message: "Bad upload" }, 400); }
  if (form.get("botcheck")) return json({ success: false, message: "Rejected" }, 400);
  const file = form.get("cv");
  if (!file || typeof file === "string") return json({ success: false, message: "No file attached" }, 400);
  if (file.size === 0 || file.size > MAX_BYTES) return json({ success: false, message: "The file must be under 5 MB" }, 413);

  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!TYPES[ext]) return json({ success: false, message: "Please attach a PDF or Word file" }, 415);
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!magicOk(ext, head)) return json({ success: false, message: "That file does not look like a PDF or Word document" }, 415);

  const safe = file.name.replace(/[^\w.\- ]+/g, "_").slice(-80);
  const key = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}/${safe}`;
  await env.CVS.put(key, file.stream(), {
    httpMetadata: { contentType: TYPES[ext], contentDisposition: `attachment; filename="${safe}"` },
  });
  const exp = Math.floor(Date.now() / 1000) + LINK_DAYS * 86400;
  const sig = await sign(env.CV_SECRET, `${key}|${exp}`);
  const link = `${url.origin}/api/cv/${encodeURIComponent(key)}?exp=${exp}&sig=${sig}`;
  return json({ success: true, link, name: safe });
}

async function download(env, url) {
  if (!env.CV_SECRET || !env.CVS) return new Response("Not available", { status: 503 });
  const key = decodeURIComponent(url.pathname.slice("/api/cv/".length));
  const exp = Number(url.searchParams.get("exp"));
  const sig = url.searchParams.get("sig") || "";
  if (!exp || exp < Date.now() / 1000) return new Response("This link has expired", { status: 410 });
  const want = await sign(env.CV_SECRET, `${key}|${exp}`);
  if (!timingSafeEqual(want, sig)) return new Response("Forbidden", { status: 403 });
  const obj = await env.CVS.get(key);
  if (!obj) return new Response("Not found", { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set("Cache-Control", "private, no-store");
  h.set("X-Robots-Tag", "noindex");
  return new Response(obj.body, { headers: h });
}

function magicOk(ext, b) {
  if (ext === "pdf") return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // %PDF
  if (ext === "docx") return b[0] === 0x50 && b[1] === 0x4b; // ZIP
  if (ext === "doc") return b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0; // OLE2
  return false;
}

