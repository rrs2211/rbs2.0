// Enquiry list and visitor counts for the admin panel, kept in the D1 database bound as SITE_DB.
//   POST /api/hit                     a page view, the time spent on it, or a WhatsApp/call/email/booking click (assets/site.js)
//   POST /api/enquiry                 a copy of a form that was just emailed through Web3Forms (assets/site.js)
//   /api/admin/enquiries[/<id>]       list, add, change and delete enquiries (signed in only, see admin.js)
//   GET /api/admin/visitors?days=30   page views, time on page, sources and places
// No cookies and no IP addresses are stored. A visit is a random number kept in the visitor's browser tab.
// Page views and clicks are deleted after KEEP_DAYS. policies.html describes all of this, so keep the two in step.
// Tables are created on first use. Without SITE_DB (branch previews) the public calls do nothing.

import { json, todayIST } from "./util.js";

const KEEP_DAYS = 395; // 13 months
const MAX_SECS = 1800; // the most time counted for one page view
const MAX_ENQUIRIES_A_DAY = 300; // stops a script from filling the list
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|python|curl|wget/i;
const CLICKS = ["whatsapp", "call", "email", "booking", "booked"];
export const STATUSES = ["New", "Contacted", "Meeting booked", "Proposal sent", "Won", "Closed"];

const cut = (v, n) => String(v ?? "").trim().slice(0, n);
const UUID = /^[0-9a-f-]{32,36}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

let ready;
function tables(db) {
  ready ||= db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS views (id TEXT PRIMARY KEY, day TEXT NOT NULL, path TEXT NOT NULL, title TEXT NOT NULL,
      visit TEXT NOT NULL, source TEXT NOT NULL, country TEXT NOT NULL, region TEXT NOT NULL, device TEXT NOT NULL, secs INTEGER) WITHOUT ROWID`),
    db.prepare("CREATE INDEX IF NOT EXISTS views_day ON views (day)"),
    db.prepare("CREATE TABLE IF NOT EXISTS clicks (id INTEGER PRIMARY KEY, day TEXT NOT NULL, path TEXT NOT NULL, visit TEXT NOT NULL, kind TEXT NOT NULL)"),
    db.prepare("CREATE INDEX IF NOT EXISTS clicks_day ON clicks (day)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS enquiries (id INTEGER PRIMARY KEY, created_at TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL,
      service TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, company TEXT NOT NULL, message TEXT NOT NULL,
      page TEXT NOT NULL, first_page TEXT NOT NULL, source TEXT NOT NULL, place TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New', owner TEXT NOT NULL DEFAULT '', follow_up TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '')`),
    db.prepare("CREATE INDEX IF NOT EXISTS enquiries_day ON enquiries (day)"),
  ]).catch((e) => { ready = null; throw e; });
  return ready;
}

// One address per page: no .html, no trailing slash.
export function cleanPath(p) {
  p = cut(p, 200).replace(/[?#].*$/, "").replace(/\.html$/, "").replace(/\/index$/, "/").replace(/(.)\/+$/, "$1");
  return /^\/[\w\-./%]*$/.test(p) ? p : "";
}

function dayBack(n) { return new Date(Date.parse(todayIST()) - n * 86400000).toISOString().slice(0, 10); }

// Only this site's own pages may post here, and only so often from one connection.
async function allowed(request, env, url, what, delta) {
  const origin = request.headers.get("Origin") || "";
  if (origin !== url.origin) return false;
  if (!env.TRACK_LIMIT) return true;
  return (await env.TRACK_LIMIT.limit({ key: `${what}:${request.headers.get("CF-Connecting-IP") || ""}`, delta })).success;
}

async function body(request, max) {
  const t = await request.text();
  if (t.length > max) return null;
  try { const j = JSON.parse(t); return j && typeof j === "object" ? j : null; } catch { return null; }
}

// ---------- Public calls ----------

export async function hit(request, env, ctx, url) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const db = env.SITE_DB, ua = request.headers.get("User-Agent") || "";
  if (!db || !ua || BOTS.test(ua) || !(await allowed(request, env, url, "hit", 1))) return done;
  const b = await body(request, 2000);
  if (!b) return done;
  await tables(db);

  if (b.t === "time") {
    const secs = Math.min(MAX_SECS, Math.round(Number(b.secs)));
    if (UUID.test(b.id) && secs > 0) await db.prepare("UPDATE views SET secs = MAX(COALESCE(secs, 0), ?) WHERE id = ? AND day >= ?").bind(secs, b.id, dayBack(1)).run();
    return done;
  }
  const path = cleanPath(b.path);
  if (!path || !UUID.test(b.visit)) return done;
  if (b.t === "view" && UUID.test(b.id)) {
    const cf = request.cf || {};
    const device = b.app ? "App" : /ipad|tablet|android(?!.*mobile)/i.test(ua) ? "Tablet" : /mobi|iphone/i.test(ua) ? "Phone" : "Computer";
    await db.prepare("INSERT OR IGNORE INTO views (id, day, path, title, visit, source, country, region, device) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(b.id, todayIST(), path, cut(b.title, 120), b.visit, cut(b.source, 60), cut(cf.country, 2), cut(cf.region, 60), device).run();
    if (Math.random() < 0.01) ctx.waitUntil(purge(db));
  } else if (b.t === "click" && CLICKS.includes(b.kind)) {
    await db.prepare("INSERT INTO clicks (day, path, visit, kind) VALUES (?, ?, ?, ?)").bind(todayIST(), path, b.visit, b.kind).run();
  }
  return done;
}

function purge(db) {
  const old = dayBack(KEEP_DAYS);
  return db.batch([db.prepare("DELETE FROM views WHERE day < ?").bind(old), db.prepare("DELETE FROM clicks WHERE day < ?").bind(old)]);
}

// What kind of form it was, from the subject line each form carries.
export function kindOf(subject) {
  if (/application/i.test(subject)) return "Job application";
  if (/guide|profile/i.test(subject)) return "Guide download";
  if (/newsletter/i.test(subject)) return "Newsletter";
  if (/meeting booked/i.test(subject)) return "Meeting booked";
  if (/call|meeting/i.test(subject)) return "Call request";
  if (/chat/i.test(subject)) return "Chat question";
  return "Enquiry";
}

const INSERT = `INSERT INTO enquiries (created_at, day, kind, service, name, email, phone, company, message, page, first_page, source, place, status, owner, follow_up, notes)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

export async function enquiry(request, env, url) {
  const db = env.SITE_DB;
  if (!db) return json({ success: true });
  if (!(await allowed(request, env, url, "enquiry", 20))) return json({ success: false }, 403);
  const b = await body(request, 20000);
  if (!b || (!b.name && !b.email)) return json({ success: false }, 400);
  await tables(db);
  const now = new Date().toISOString();
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM enquiries WHERE day = ?").bind(todayIST()).first();
  if (n >= MAX_ENQUIRIES_A_DAY) return json({ success: false }, 429);
  const cf = request.cf || {}, kind = kindOf(cut(b.subject, 200));
  await db.prepare(INSERT).bind(now, todayIST(), kind, cut(b.service, 120), cut(b.name, 120), cut(b.email, 200), cut(b.phone, 40), cut(b.company, 160),
    cut(b.message, 6000), cleanPath(b.page), cleanPath(b.first_page), cut(b.source, 60), [cut(cf.region, 60), cut(cf.country, 2)].filter(Boolean).join(", "),
    kind === "Meeting booked" ? "Meeting booked" : "New", "", "", "").run();
  return json({ success: true });
}

// ---------- Admin calls (admin.js has already checked the sign-in) ----------

export async function trackAdmin(request, env, url, path) {
  const db = env.SITE_DB, m = request.method;
  if (!db) return json({ success: false, message: "The SITE_DB database is not connected" }, 503);
  await tables(db);
  if (path === "/visitors" && m === "GET") return visitors(db, url);
  if (path === "/enquiries" && m === "GET") {
    const { results } = await db.prepare("SELECT * FROM enquiries ORDER BY id DESC LIMIT 3000").all();
    return json({ success: true, enquiries: results, statuses: STATUSES });
  }
  const one = path.match(/^\/enquiries\/(\d+)$/), id = one && Number(one[1]);
  if (one && m === "DELETE") { await db.prepare("DELETE FROM enquiries WHERE id = ?").bind(id).run(); return json({ success: true }); }
  const b = m === "POST" || m === "PATCH" ? await body(request, 30000) : null;
  if (path === "/enquiries" && m === "POST") {
    const f = b && fields(b);
    if (!f || !f.name) return json({ success: false, message: "Please give a name" }, 400);
    await db.prepare(INSERT).bind(new Date().toISOString(), todayIST(), "Added by hand", f.service || "", f.name, f.email || "", f.phone || "", f.company || "",
      f.message || "", "", "", f.source || "", "", f.status || "New", f.owner || "", f.follow_up || "", f.notes || "").run();
    return json({ success: true });
  }
  if (one && m === "PATCH") {
    const f = b && fields(b), keys = Object.keys(f || {});
    if (!keys.length) return json({ success: false, message: "Nothing to save" }, 400);
    // Column names come from the fixed list in fields(), never from the request.
    const r = await db.prepare(`UPDATE enquiries SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).bind(...keys.map((k) => f[k]), id).run();
    return r.meta.changes ? json({ success: true }) : json({ success: false, message: "That enquiry no longer exists" }, 404);
  }
  return json({ success: false, message: "Not found" }, 404);
}

const LIMITS = { name: 120, email: 200, phone: 40, company: 160, service: 120, source: 60, message: 6000, owner: 80, notes: 6000 };
function fields(b) {
  const out = {};
  for (const [k, n] of Object.entries(LIMITS)) if (typeof b[k] === "string") out[k] = cut(b[k], n);
  if (STATUSES.includes(b.status)) out.status = b.status;
  if (b.follow_up === "" || DAY.test(b.follow_up)) out.follow_up = b.follow_up;
  return out;
}

async function visitors(db, url) {
  const days = Math.min(KEEP_DAYS, Math.max(1, Math.round(Number(url.searchParams.get("days"))) || 30));
  const from = dayBack(days - 1), before = dayBack(days * 2 - 1);
  const q = (sql, ...a) => db.prepare(sql).bind(...a);
  // AVG and SUM skip rows with no time, which happens when a phone closes the page before it can report.
  const totals = `SELECT COUNT(*) AS views, COUNT(DISTINCT visit) AS visits, AVG(secs) AS page_secs,
    1.0 * SUM(secs) / COUNT(DISTINCT CASE WHEN secs IS NOT NULL THEN visit END) AS visit_secs FROM views WHERE day >= ? AND day < ?`;
  const top = (col) => q(`SELECT ${col}, COUNT(DISTINCT visit) AS visits FROM views WHERE day >= ? GROUP BY ${col} ORDER BY visits DESC LIMIT 12`, from);
  const r = await db.batch([
    q(totals, from, "9999"), q(totals, before, from),
    q("SELECT day, COUNT(*) AS views, COUNT(DISTINCT visit) AS visits FROM views WHERE day >= ? GROUP BY day ORDER BY day", from),
    q("SELECT path, MAX(title) AS title, COUNT(*) AS views, COUNT(DISTINCT visit) AS visits, AVG(secs) AS secs FROM views WHERE day >= ? GROUP BY path ORDER BY views DESC, path LIMIT 500", from),
    q("SELECT path, kind, COUNT(*) AS n FROM clicks WHERE day >= ? GROUP BY path, kind", from),
    q("SELECT page AS path, COUNT(*) AS n FROM enquiries WHERE day >= ? AND page <> '' AND kind <> 'Meeting booked' GROUP BY page", from),
    top("source"), top("country, region"), top("device"),
    q("SELECT MIN(day) AS day FROM views"),
  ]);
  const rows = (i) => r[i].results;
  return json({ success: true, from, to: todayIST(), days, since: rows(9)[0].day, totals: rows(0)[0], previous: rows(1)[0], daily: rows(2), pages: rows(3),
    clicks: rows(4), enquiries: rows(5), sources: rows(6), places: rows(7), devices: rows(8) });
}
