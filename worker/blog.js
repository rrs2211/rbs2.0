// Blog posts written in the admin panel. They are stored in the CONTENT KV namespace and
// rendered on the fly inside the layout of an existing static post, so the header, footer,
// styles and menus always match the rest of the site.
//
//   posts            index: [{ slug, title, desc, tag, date, status, image, updated }]
//   post:<slug>      the full post

import { esc, longDate, todayIST, asset, htmlResponse, getJSON } from "./util.js";

// Any static post works as the layout; this one has every block a post can have.
const TEMPLATE = "/insights/gst-registration-composition-scheme-small-business";
const SITE = "https://rbshah.co.in";

export const CATS = {
  "Income tax": ["#7ED957", "doc"],
  NRI: ["#5ED3C6", "globe"],
  GST: ["#F6C343", "invoice"],
  "US tax": ["#8DB8FF", "stripes"],
  "Ind AS": ["#C9B0FF", "scale"],
  Finance: ["#FFD36E", "chart"],
  Subsidies: ["#FFA96B", "factory"],
};

// Where the "How the RB Shah team can help" button points. Never the CA firm's page (ICAI rules).
export const HELP_LINKS = {
  consulting: ["services#consulting", "Talk to R B Shah Consultancy LLP"],
  us: ["us", "Talk to the RB Shah US Desk"],
  management: ["management-consulting", "Talk to Management Consulting"],
  legal: ["legal", "Talk to RB Shah Legal"],
};

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function visiblePosts(env) {
  const all = await getJSON(env, "posts", []);
  const today = todayIST();
  return all
    .filter((p) => p.status === "published" && p.date <= today)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.updated || "").localeCompare(a.updated || "")));
}

export function imageUrl(p, prefix) {
  return p.image ? p.image : `${prefix}img/${p.slug}.svg`;
}

// A post card in the same markup as the static ones. prefix is the path to /insights/ from the page.
export function card(p, prefix) {
  return (
    `<a class="pcard" href="${prefix}${p.slug}" data-cat="${esc(p.tag)}"><img src="${esc(imageUrl(p, prefix))}" width="1200" height="630" alt="" loading="lazy">` +
    `<div class="pc-b"><span class="tag">${esc(p.tag)}</span><h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p></div></a>`
  );
}

// ---------- Sanitizing the body HTML from the editor ----------

const KEEP = new Set(["p", "br", "h2", "h3", "h4", "b", "strong", "i", "em", "u", "ul", "ol", "li", "a", "img", "blockquote",
  "table", "thead", "tbody", "tr", "th", "td", "hr", "sup", "sub", "code", "figure", "figcaption"]);
const DROP = new Set(["script", "style", "iframe", "object", "embed", "noscript", "template", "svg", "math", "form", "input",
  "button", "select", "textarea", "head", "title", "meta", "link", "video", "audio", "canvas"]);

function safeHref(v) {
  v = String(v || "").trim();
  if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
  if (/^(\/|#|\.\.\/)/.test(v) && !/^\/\//.test(v)) return v;
  if (/^[a-z0-9][\w\-./#?=&%]*$/i.test(v) && !v.includes(":")) return v; // relative link
  return "";
}

function safeSrc(v) {
  v = String(v || "").trim();
  if (/^\/media\/[\w.\-]+$/.test(v)) return v;
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v;
  return "";
}

export async function sanitize(html) {
  const rw = new HTMLRewriter()
    .on("*", {
      element(el) {
        const t = el.tagName.toLowerCase();
        if (DROP.has(t)) return el.remove();
        if (!KEEP.has(t)) return el.removeAndKeepContent();
        const attrs = [...el.attributes];
        const keep = {};
        for (const [n, v] of attrs) {
          if (t === "a" && n === "href") keep.href = safeHref(v);
          else if (t === "img" && n === "src") keep.src = safeSrc(v);
          else if (t === "img" && n === "alt") keep.alt = v.slice(0, 300);
          else if ((t === "h2" || t === "h3") && n === "id" && /^[a-z0-9-]{1,80}$/.test(v)) keep.id = v;
          else if ((t === "td" || t === "th") && (n === "colspan" || n === "rowspan") && /^\d{1,2}$/.test(v)) keep[n] = v;
        }
        for (const [n] of attrs) el.removeAttribute(n);
        if (t === "img" && !keep.src) return el.remove();
        if (t === "a" && !keep.href) return el.removeAndKeepContent();
        for (const [n, v] of Object.entries(keep)) el.setAttribute(n, v);
        if (t === "a" && /^https?:/i.test(keep.href) && !keep.href.startsWith(SITE)) el.setAttribute("rel", "noopener");
        if (t === "img") el.setAttribute("loading", "lazy");
      },
      comments(c) { c.remove(); },
    })
    .onDocument({ doctype() {}, comments(c) { c.remove(); } });
  return (await rw.transform(new Response(String(html || ""))).text()).trim();
}

// ---------- Rendering one post ----------

function decode(s) {
  return s.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
}

function bodyForPage(html) {
  return html
    .replace(/<blockquote>/g, '<div class="callout">')
    .replace(/<\/blockquote>/g, "</div>")
    .replace(/<table>/g, '<div class="tblwrap"><table class="tbl">')
    .replace(/<\/table>/g, "</table></div>")
    .replace(/src="\/media\//g, 'src="../media/');
}

function article(p) {
  const out = [];
  const kp = (p.keypoints || []).filter(Boolean);
  if (kp.length) out.push(`<div class="keypts"><h2 id="key-points">Key points</h2><ul>${kp.map((k) => `<li>${esc(k)}</li>`).join("")}</ul></div>`);
  out.push(bodyForPage(p.body || ""));
  const help = (p.help || []).filter(Boolean);
  const [href, label] = HELP_LINKS[p.helplink] || HELP_LINKS.consulting;
  out.push(
    `<div class="helpbox"><h2 id="how-we-help">How the RB Shah team can help</h2>` +
      (help.length ? `<ul>${help.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : "") +
      `<p class="helpbtns"><a class="btn btn--ink" href="../${href}">${esc(label)} <span class="arr">&rarr;</span></a> <a class="btn btn--ghost" href="../contact">Ask a question</a> <a class="tlink" href="../services">See all services</a></p></div>`
  );
  const faq = (p.faq || []).filter((f) => f && f.q && f.a);
  if (faq.length) out.push(`<h2 id="faq">Questions people ask</h2><div class="faq">${faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</div>`);
  const src = (p.sources || []).filter((s) => s && s.url && /^https?:\/\//i.test(s.url));
  if (src.length) out.push(`<div class="srcs"><h3>Sources</h3><ul>${src.map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.label || s.url)}</a></li>`).join("")}</ul></div>`);
  out.push(`<p class="note">General information as of ${esc(longDate(p.date))}, not advice on your facts. Laws and rates change; check the current position before you act. See our <a href="../policies#disclaimer">disclaimer</a>.</p>`);
  return out.join("\n");
}

function toc(p) {
  const items = [];
  for (const m of (p.body || "").matchAll(/<h2 id="([a-z0-9-]+)">([\s\S]*?)<\/h2>/g)) items.push([m[1], decode(m[2])]);
  items.push(["how-we-help", "How RB Shah can help"]);
  if ((p.faq || []).some((f) => f && f.q && f.a)) items.push(["faq", "Questions people ask"]);
  return items.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join("");
}

function readMins(p) {
  const text = decode([p.body || "", ...(p.keypoints || []), ...(p.help || [])].join(" "));
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));
}

function jsonLd(p, url, img) {
  const org = { "@type": "Organization", "@id": `${SITE}/#org`, name: "RB Shah Group", url: `${SITE}/`, logo: `${SITE}/assets/brand/icon-512.png` };
  const graph = [
    { "@type": "BlogPosting", headline: p.title, description: p.desc, url, mainEntityOfPage: url, image: img,
      datePublished: p.date, dateModified: (p.updated || p.date).slice(0, 10), inLanguage: "en-IN", articleSection: p.tag, author: org, publisher: org },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Insights", item: `${SITE}/insights` },
      { "@type": "ListItem", position: 3, name: p.title, item: url } ] },
  ];
  const faq = (p.faq || []).filter((f) => f && f.q && f.a);
  if (faq.length) graph.push({ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

export async function renderPost(env, url, p, { preview = false } = {}) {
  const tpl = await asset(env, url, TEMPLATE);
  if (!tpl.ok) return new Response("Template post missing", { status: 500 });
  const pageUrl = `${SITE}/insights/${p.slug}`;
  const ogImg = p.image && !/\.svg$/i.test(p.image) ? new URL(p.image, SITE).toString() : `${SITE}/assets/brand/og-image.png`;
  const heroImg = p.image ? (p.image.startsWith("/media/") ? ".." + p.image : p.image) : `img/${p.slug}.svg`;
  const others = (await visiblePosts(env)).filter((q) => q.slug !== p.slug).slice(0, 3);
  const title = `${p.title} | RB Shah Group`;

  const setContent = (v) => ({ element(el) { el.setAttribute("content", v); } });
  let rw = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(title); } })
    .on('meta[name="description"]', setContent(p.desc))
    .on('meta[property="og:title"]', setContent(title))
    .on('meta[property="og:description"]', setContent(p.desc))
    .on('meta[property="og:url"]', setContent(pageUrl))
    .on('meta[property="og:image"]', setContent(ogImg))
    .on('meta[property="og:image:width"]', { element(el) { el.remove(); } })
    .on('meta[property="og:image:height"]', { element(el) { el.remove(); } })
    .on('meta[name="twitter:title"]', setContent(title))
    .on('meta[name="twitter:description"]', setContent(p.desc))
    .on('meta[name="twitter:image"]', setContent(ogImg))
    .on('link[rel="canonical"]', { element(el) { el.setAttribute("href", pageUrl); } })
    .on('script[type="application/ld+json"]', { element(el) { el.setInnerContent(jsonLd(p, pageUrl, ogImg), { html: true }); } })
    .on(".blog-hero .eyebrow", { element(el) { el.setInnerContent(`${esc(p.tag)} &middot; ${esc(longDate(p.date))}`, { html: true }); } })
    .on(".blog-hero h1", { element(el) { el.setInnerContent(p.title); } })
    .on(".blog-hero .lede", { element(el) { el.setInnerContent(p.desc); } })
    .on(".blog-hero .blog-meta", { element(el) {
      el.setInnerContent(`<span><b>${readMins(p)} min read</b></span><span>By the RB Shah Group editorial team</span><span>Updated ${esc(longDate((p.updated || p.date).slice(0, 10)))}</span>`, { html: true });
    } })
    .on(".blog-hero figure.feat img", { element(el) { el.setAttribute("src", heroImg); el.setAttribute("alt", p.title); } })
    .on("article.prose", { element(el) { el.setInnerContent(article(p), { html: true }); } })
    .on("aside.toc ol", { element(el) { el.setInnerContent(toc(p), { html: true }); } })
    .on("main > section.sec--mist", { element(el) { if (!others.length) el.remove(); } })
    .on("main > section.sec--mist .g3", { element(el) { el.setInnerContent(others.map((q) => card(q, "")).join(""), { html: true }); } });
  if (preview) {
    rw = rw
      .on("head", { element(el) { el.append('<meta name="robots" content="noindex">', { html: true }); } })
      .on("body", { element(el) {
        el.prepend(`<div style="position:sticky;top:0;z-index:99;background:#7a4b00;color:#fff;padding:8px 16px;font:600 14px/1.4 sans-serif;text-align:center">Preview: this post is ${p.status === "published" ? "scheduled for " + esc(longDate(p.date)) : "a draft"} and is not public yet. <a href="/admin/" style="color:#fff">Back to admin</a></div>`, { html: true });
      } });
  }
  const out = rw.transform(tpl);
  return htmlResponse(out.body, tpl, preview ? { "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } : {});
}

// ---------- Header image for posts without an uploaded one ----------

function wrap(text, n) {
  const lines = [];
  let cur = "";
  for (const w of String(text).split(/\s+/)) {
    if (cur && cur.length + w.length + 1 > n) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

function motif(kind, acc) {
  const s = `fill="none" stroke="${acc}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
  const w = `fill="none" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
  const wf = w.replace('fill="none" ', "");
  switch (kind) {
    case "doc": return `<g transform="translate(840 150)"><rect width="230" height="300" rx="14" fill="#FFFFFF" fill-opacity=".08" ${wf}/><path d="M40 60h150M40 100h150M40 140h110M40 180h130" ${w}/><circle cx="185" cy="255" r="62" fill="${acc}"/><text x="185" y="280" text-anchor="middle" font-size="76" font-weight="700" fill="#0F2A18" font-family="Arial,sans-serif">&#8377;</text></g>`;
    case "globe": return `<g transform="translate(960 300)"><circle r="150" fill="#FFFFFF" fill-opacity=".06" ${wf}/><ellipse rx="62" ry="150" ${w}/><path d="M-150 0h300M-130 -75h260M-130 75h260" ${w}/><path d="M180 -60l14 -38 22 32z" fill="${acc}"/></g>`;
    case "invoice": return `<g transform="translate(850 130)"><path d="M0 0h220v330l-28 -18-28 18-28 -18-28 18-28 -18-28 18-28 -18-24 18z" fill="#FFFFFF" fill-opacity=".08" ${wf}/><path d="M36 60h148M36 100h100M36 140h148M36 180h80" ${w}/><rect x="36" y="220" width="148" height="56" rx="8" fill="${acc}"/><text x="110" y="259" text-anchor="middle" font-size="30" font-weight="700" fill="#0F2A18" font-family="Arial,sans-serif">GST</text></g>`;
    case "stripes": return `<g transform="translate(810 160)"><rect width="300" height="300" rx="16" fill="#FFFFFF" fill-opacity=".06"/>${[40, 80, 120, 160, 200, 240, 280].map((y, i) => `<path d="M0 ${y}h300" ${i % 2 ? w : s}/>`).join("")}<rect width="130" height="130" rx="10" fill="${acc}"/><text x="65" y="98" text-anchor="middle" font-size="90" font-weight="700" fill="#0F2A18" font-family="Arial,sans-serif">$</text></g>`;
    case "scale": return `<g transform="translate(960 160)"><path d="M0 0v290M-90 290h180M-160 60h320" ${w}/><circle r="16" fill="${acc}"/><path d="M-160 60l-60 120h120zM160 60l-60 120h120z" ${s}/><path d="M-225 180a60 30 0 0 0 130 0M95 180a60 30 0 0 0 130 0" fill="${acc}" fill-opacity=".9"/></g>`;
    case "chart": return `<g transform="translate(800 140)"><path d="M0 0v320h330" ${w}/><rect x="30" y="220" width="46" height="100" fill="#FFFFFF" fill-opacity=".18"/><rect x="100" y="170" width="46" height="150" fill="#FFFFFF" fill-opacity=".18"/><rect x="170" y="120" width="46" height="200" fill="#FFFFFF" fill-opacity=".18"/><rect x="240" y="60" width="46" height="260" fill="#FFFFFF" fill-opacity=".18"/><path d="M20 240l80 -60 70 30 120 -150" ${s.replace('stroke-width="5"', 'stroke-width="8"')}/></g>`;
    case "factory": return `<g transform="translate(800 150)"><path d="M0 300v-150l80 50v-50l80 50v-50l80 50v-170h50v270z" fill="#FFFFFF" fill-opacity=".08" ${wf}/><path d="M40 250h40M120 250h40M200 250h40" ${w}/><circle cx="300" cy="30" r="58" fill="${acc}"/><text x="300" y="52" text-anchor="middle" font-size="60" font-weight="700" fill="#0F2A18" font-family="Arial,sans-serif">%</text></g>`;
  }
  return "";
}

export function headerSvg(p) {
  const [acc, kind] = CATS[p.tag] || CATS.Finance;
  const stat = p.stat || "";
  const fs = stat.length <= 7 ? 108 : stat.length <= 10 ? 84 : 64;
  const sll = wrap(p.statlabel || "", 40).slice(0, 2);
  const y0 = fs > 80 ? 310 : 290;
  const dy = 36 * Math.max(0, sll.length - 1);
  const lines = wrap(p.short || p.title, 30).slice(0, 3);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="${esc(p.title)}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F2A18"/><stop offset="1" stop-color="#155C1E"/></linearGradient>
<pattern id="p" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#FFFFFF" stroke-opacity=".05"/></pattern></defs>
<rect width="1200" height="630" fill="url(#g)"/><rect width="1200" height="630" fill="url(#p)"/>
<circle cx="1130" cy="-20" r="230" fill="${acc}" fill-opacity=".16"/><circle cx="700" cy="690" r="170" fill="none" stroke="${acc}" stroke-opacity=".35" stroke-width="3" stroke-dasharray="10 12"/>
${motif(kind, acc)}
<g font-family="Calibri,Carlito,'Segoe UI',Arial,sans-serif">
<rect x="80" y="70" width="${24 + 15 * p.tag.length}" height="42" rx="21" fill="${acc}"/><text x="92" y="99" font-size="22" font-weight="700" letter-spacing="2" fill="#0F2A18">${esc(p.tag.toUpperCase())}</text>
<text x="76" y="${fs > 80 ? 250 : 240}" font-size="${fs}" font-weight="700" fill="${acc}" letter-spacing="-2">${esc(stat)}</text>
${sll.map((l, i) => `<text x="80" y="${y0 + i * 36}" font-size="30" fill="#FFFFFF" fill-opacity=".85">${esc(l)}</text>`).join("")}
<path d="M80 ${352 + dy}h90" stroke="${acc}" stroke-width="4"/><path d="M80 ${362 + dy}h90" stroke="${acc}" stroke-width="4"/>
${lines.map((l, i) => `<text x="80" y="${430 + dy + i * 46}" font-size="38" font-weight="700" fill="#FFFFFF">${esc(l)}</text>`).join("")}
<text x="1120" y="590" text-anchor="end" font-size="22" fill="#FFFFFF" fill-opacity=".7">rbshah.co.in &#183; Insights</text>
</g></svg>`;
}
