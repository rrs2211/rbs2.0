// Serves the static site, plus two small endpoints for CV uploads on the careers forms:
//   POST /api/cv           store one PDF or Word file in R2, return a signed download link
//   GET  /api/cv/<key>     download a stored CV, only with a valid, unexpired signature
// The link is then sent to Web3Forms by the browser with the rest of the application,
// so the email to the office carries a private link instead of the file.

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const LINK_DAYS = 180; // how long the emailed link keeps working
const TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/cv" && request.method === "POST") return upload(request, env, url);
    if (url.pathname.startsWith("/api/cv/") && request.method === "GET") return download(env, url);
    if (url.pathname.startsWith("/api/")) return json({ success: false, message: "Not found" }, 404);
    return env.ASSETS.fetch(request);
  },
};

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

async function sign(secret, data) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data)));
  return [...s].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
