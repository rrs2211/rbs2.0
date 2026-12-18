// TaskHub at /rbs/ is served live from its own repository, github.com/rrs2211/rbstasks
// (index.html on the main branch). A push there shows up here within about a minute,
// with no build or deploy on this side.
// The copy at rbs/index.html in this repository is only a fallback for when GitHub
// can't be reached, so it can be out of date without harm.

const SOURCE = "https://raw.githubusercontent.com/rrs2211/rbstasks/main/index.html";
const EDGE_TTL = 60; // seconds Cloudflare keeps a fetched copy before asking GitHub again

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-cache",
  "X-Robots-Tag": "noindex",
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export async function taskhub(request, env, ctx, url) {
  const p = url.pathname;
  if (p === "/rbs") return Response.redirect(`${url.origin}/rbs/${url.search}`, 301);
  if (p !== "/rbs/" && p !== "/rbs/index.html") return env.ASSETS.fetch(request);

  const cache = caches.default;
  const key = new Request(`${url.origin}/__taskhub_source`);
  let body = null;
  try {
    const hit = await cache.match(key);
    if (hit) body = await hit.text();
  } catch {}

  if (body === null) {
    try {
      // GitHub's own CDN holds raw files for up to 5 minutes; a query that changes each
      // minute asks it for a fresh copy so new pushes are not held back that long.
      const bust = Math.floor(Date.now() / (EDGE_TTL * 1000));
      const res = await fetch(`${SOURCE}?v=${bust}`, { headers: { "User-Agent": "rbs2-0-worker" } });
      if (res.ok) {
        body = await res.text();
        // Guard against an empty or non-HTML answer replacing the app.
        if (body.length < 1000 || !/<html/i.test(body)) body = null;
      }
      if (body !== null) {
        const copy = new Response(body, { headers: { "Cache-Control": `public, max-age=${EDGE_TTL}` } });
        const put = cache.put(key, copy);
        if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
      }
    } catch (e) {
      console.error("taskhub fetch failed", e && e.stack);
    }
  }

  if (body === null) {
    // GitHub is unreachable: serve the copy kept in this repository.
    const fallback = await env.ASSETS.fetch(new Request(`${url.origin}/rbs/`, request));
    const res = new Response(fallback.body, fallback);
    res.headers.set("X-TaskHub-Source", "fallback");
    return res;
  }
  const headers = { ...HEADERS, "X-TaskHub-Source": "github" };
  return new Response(request.method === "HEAD" ? null : body, { headers });
}
