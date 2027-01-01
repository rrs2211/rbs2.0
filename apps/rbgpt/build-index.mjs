// Writes worker/chat-index.json: the title, description and headings of every public page, which worker/chat.js
// searches to find the pages to read for an answer. Pages missing from it are still found by their address.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const out = [];
for (const [, loc] of readFileSync(root + "sitemap.xml", "utf8").matchAll(/<loc>https:\/\/rbshah\.co\.in(\/[^<]*)<\/loc>/g)) {
  const path = loc.replace(/\/$/, "") || "/";
  const file = [path + ".html", path + "/index.html"].map((f) => root + f.slice(1)).find(existsSync);
  // The CA firm's page stays out (ICAI), and translated copies would repeat the English pages.
  if (!file || path === "/" || /^\/(chartered-accountants|hi|gu)(\/|$)/.test(path)) continue;
  const html = readFileSync(file, "utf8"), main = (html.match(/<main[\s\S]*?<\/main>/) || [html])[0];
  const title = text((html.match(/<title>([\s\S]*?)<\/title>/) || [, path])[1]).split(" | ")[0];
  const desc = text((html.match(/<meta name="description" content="([^"]*)"/) || [, ""])[1]);
  const heads = [...main.matchAll(/<(h2|h3|summary)[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => text(m[2])).join(". ").slice(0, 600);
  out.push({ u: path, t: title, d: desc, h: heads });
}
writeFileSync(root + "worker/chat-index.json", "[\n" + out.map((p) => JSON.stringify(p)).join(",\n") + "\n]\n");
console.log(out.length + " pages indexed");
