// Public pages that pick up changes made in the admin panel. When nothing has been changed
// in the admin, each page is served exactly as it is in the repository.

import { esc, asset, htmlResponse, getJSON } from "./util.js";
import { visiblePosts, card, renderPost, headerSvg, SLUG_RE } from "./blog.js";

const SITE = "https://rbshah.co.in";

function bumpCount(html, n) {
  return html.replace(/(\d+) plain-English guides/g, (_, c) => `${Number(c) + n} plain-English guides`);
}

// /insights: new posts go first in the blog grid.
export async function insightsPage(request, env, url) {
  const posts = await visiblePosts(env);
  if (!posts.length) return env.ASSETS.fetch(request);
  const res = await asset(env, url, "/insights");
  if (!res.ok) return res;
  let html = await res.text();
  const marker = '<div class="g3" id="bgrid">';
  html = html.replace(marker, marker + posts.map((p) => card(p, "insights/")).join(""));
  return htmlResponse(bumpCount(html, posts.length), res);
}

// Home page: the newest posts lead the "Latest posts" row, which keeps its six cards.
export async function homePage(request, env, url) {
  const posts = await visiblePosts(env);
  if (!posts.length) return env.ASSETS.fetch(request);
  const res = await asset(env, url, "/");
  if (!res.ok) return res;
  let html = await res.text();
  const a = html.indexOf("<!--home-blog:start-->"), b = html.indexOf("<!--home-blog:end-->");
  if (a < 0 || b < 0) return htmlResponse(html, res);
  let block = html.slice(a, b);
  const g = block.indexOf('<div class="g3">');
  if (g >= 0) {
    const start = g + '<div class="g3">'.length;
    const cards = block.slice(start).match(/<a class="pcard"[\s\S]*?<\/a>/g) || [];
    const n = Math.max(cards.length, 3);
    const fresh = posts.map((p) => card(p, "insights/"));
    const keep = [...fresh, ...cards].slice(0, n).join("");
    const end = start + cards.join("").length;
    block = block.slice(0, start) + keep + block.slice(end);
  }
  html = html.slice(0, a) + bumpCount(block, posts.length) + html.slice(b);
  return htmlResponse(html, res);
}

// /insights/<slug> and /insights/img/<slug>.svg for posts written in the admin panel.
export async function insightsChild(request, env, url, authed) {
  const rest = url.pathname.slice("/insights/".length);
  const img = rest.match(/^img\/([a-z0-9-]+)\.svg$/);
  const slug = img ? img[1] : rest.replace(/\/$/, "");
  if (!SLUG_RE.test(slug) || !env.CONTENT) return env.ASSETS.fetch(request);
  const index = await getJSON(env, "posts", []);
  if (!index.some((p) => p.slug === slug)) return env.ASSETS.fetch(request);
  const post = await env.CONTENT.get(`post:${slug}`, { type: "json" });
  if (!post) return env.ASSETS.fetch(request);
  const preview = authed && url.searchParams.has("preview");
  const live = (await visiblePosts(env)).some((p) => p.slug === slug);
  if (!live && !preview) return env.ASSETS.fetch(new Request(new URL("/404-not-found-page", url.origin)));
  if (img) {
    return new Response(headerSvg(post), { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=300" } });
  }
  return renderPost(env, url, post, { preview: preview && !live });
}

// /services: groups and services come from the admin panel once they have been edited there.
export async function servicesPage(request, env, url) {
  const data = await getJSON(env, "services");
  if (!data || !Array.isArray(data.sections)) return env.ASSETS.fetch(request);
  const res = await asset(env, url, "/services");
  if (!res.ok) return res;
  let total = 0;
  let rw = new HTMLRewriter();
  for (const sec of data.sections) {
    if (!/^[a-z0-9-]+$/.test(sec.id || "")) continue;
    const n = (sec.groups || []).reduce((t, g) => t + (g.items || []).length, 0);
    total += n;
    rw = rw
      .on(`#${sec.id} div.acc`, { element(el) { el.setInnerContent(renderGroups(sec.groups || []), { html: true }); } })
      .on(`ul.facts a[href="#${sec.id}"]`, { element(el) { el.setInnerContent(`${n} service${n === 1 ? "" : "s"}`); } });
  }
  let html = await rw.transform(res).text();
  html = html.replace(/\d+ services across/, `${total} services across`);
  return htmlResponse(html, res);
}

function renderGroups(groups) {
  return groups
    .map((g, i) => {
      const items = (g.items || [])
        .map((it) => {
          const name = it.href ? `<a href="${esc(it.href)}">${esc(it.name)}</a>` : esc(it.name);
          return `<li><b>${name}</b>${it.desc ? `<span>${esc(it.desc)}</span>` : ""}</li>`;
        })
        .join("");
      return `<details${g.open || i === 0 ? " open" : ""}><summary><h3>${esc(g.title)}</h3>${g.sub ? `<p>${esc(g.sub)}</p>` : ""}<span class="pm" aria-hidden="true"></span></summary><ul class="subs">${items}</ul></details>`;
    })
    .join("");
}

// /us-tax-quote: fee ranges set in the admin panel are handed to assets/tools/us-quote.js.
export async function quotePage(request, env, url) {
  const prices = await getJSON(env, "prices");
  if (!prices || !prices.usQuote || !Object.keys(prices.usQuote).length) return env.ASSETS.fetch(request);
  const res = await asset(env, url, url.pathname);
  if (!res.ok) return res;
  const js = JSON.stringify({ usQuote: prices.usQuote }).replace(/</g, "\\u003c");
  const out = new HTMLRewriter()
    .on("head", { element(el) { el.append(`<script>window.RBS_PRICES=${js};</script>`, { html: true }); } })
    .transform(res);
  return htmlResponse(out.body, res);
}

// sitemap.xml: add the published admin posts.
export async function sitemap(request, env, url) {
  const posts = await visiblePosts(env);
  if (!posts.length) return env.ASSETS.fetch(request);
  const res = await asset(env, url, "/sitemap.xml");
  if (!res.ok) return res;
  const add = posts
    .map((p) => `<url><loc>${SITE}/insights/${p.slug}</loc><lastmod>${esc((p.updated || p.date).slice(0, 10))}</lastmod></url>`)
    .join("\n");
  const xml = (await res.text()).replace("</urlset>", add + "\n</urlset>");
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-cache" } });
}

// /media/<file>: images uploaded in the admin panel.
export async function media(env, url) {
  const name = url.pathname.slice("/media/".length);
  if (!/^[\w.\-]+$/.test(name) || !env.CONTENT) return new Response("Not found", { status: 404 });
  const { value, metadata } = await env.CONTENT.getWithMetadata(`media:${name}`, { type: "arrayBuffer", cacheTtl: 3600 });
  if (!value) return new Response("Not found", { status: 404 });
  return new Response(value, {
    headers: {
      "Content-Type": (metadata && metadata.type) || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
