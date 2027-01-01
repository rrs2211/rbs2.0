// npm test (Node's own runner). Bundles worker/chat.js first, because it imports JSON the way Workers does.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { readFileSync } from "node:fs";
const root = new URL("../../", import.meta.url).pathname;
const js = buildSync({ entryPoints: [root + "worker/chat.js"], bundle: true, format: "esm", write: false }).outputFiles[0].text;
const c = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

const url = new URL("https://rbshah.co.in/api/chat/ask");
const ASSETS = { fetch: async (r) => { const p = new URL(r.url).pathname; try { return new Response(readFileSync(root + (p.includes(".") ? p : p + ".html"))); } catch { return new Response("", { status: 404 }); } } };

test("hides PAN, Aadhaar and account numbers but keeps phone numbers", () => {
  assert.equal(c.mask("PAN abcde1234f ok"), "PAN [PAN hidden] ok");
  assert.equal(c.mask("aadhaar 2345 6789 0123."), "aadhaar [number hidden].");
  assert.equal(c.mask("a/c 123456789012345"), "a/c [number hidden]");
  for (const t of ["+91 73838 76074", "7383876074", "917383876074", "₹12,75,000 and 31-07-2027"]) assert.equal(c.mask(t), t);
});

test("rejects figures that are not in the material", () => {
  const src = "No tax up to ₹12.75 lakh. Due by 31 July 2027. TDS 2% above ₹50,000.";
  assert.ok(c.figuresOk("Up to **₹12.75 lakh**, by 31 July 2027, 2% above ₹50,000.", src));
  assert.ok(c.figuresOk("₹12,75,000 સુધી, ૩૧ July", src));
  assert.ok(c.figuresOk("1. First\n2. Second", src));
  assert.ok(!c.figuresOk("5% above ₹50,000", src));
  assert.ok(!c.figuresOk("₹12.75 crore", src));
});

test("reads the last line and drops links", () => {
  assert.deepEqual(c.parse("See [this](http://x.y) [2].\nMETA source=2 team=yes"), { answer: "See this.", source: 2, team: true });
});

test("finds the right material", async () => {
  for (const [q, want] of [
    ["When do I have to file my ITR for salary?", /31 July 2027/],
    ["Do I need GST registration for a small shop?", /₹40 lakh|₹20 lakh/],
    ["I am an NRI selling my flat in Rajkot, what TDS will the buyer cut?", /NRI/],
    ["what is form 5472 for a single member LLC", /5472/],
    ["hotel subsidy gujarat tourism policy", /[Tt]ourism/],
    ["DRC-01 notice from GST department, how many days to reply", /GST/],
  ]) {
    const m = await c.material({ ASSETS }, url, q);
    console.log(q, "=>", m.map((x) => x.title + " (" + x.s.toFixed(1) + ", " + x.text.length + ")"));
    assert.match(m.map((x) => x.text).join("\n"), want);
  }
});

test("replies, with follow-up rewriting, and drops invented figures", async () => {
  const calls = [];
  const AI = (texts) => ({ run: async (_m, o) => { calls.push(o.messages); return { choices: [{ message: { content: texts.shift() } }] }; } });
  const r = await c.reply({ ASSETS, AI: AI(["Is GST registration needed for services?", "Yes, above **₹20 lakh**.\nMETA source=1 team=no"]) }, url, "and for services?", [{ who: "you", text: "GST registration limit?" }, { who: "bot", text: "₹40 lakh for goods." }]);
  assert.equal(r.answer, "Yes, above **₹20 lakh**."); assert.equal(calls.length, 2); assert.ok(r.link.u.startsWith("/"));
  assert.equal(await c.reply({ ASSETS, AI: AI(["It is ₹73 lakh.\nMETA source=1 team=no"]) }, url, "GST registration limit?", []), null);
});

test("digest puts chats that need a person first and escapes text", () => {
  const at = Date.UTC(2027, 0, 1, 5, 0), row = (sid, who, kind, text) => ({ sid, at, page: "/us", kind, who, text });
  const m = c.digest("2027-01-01", [row("a", "you", "ai", "Hi <b>"), row("a", "bot", "ai", "**Yes**"), row("b", "you", "ai-team", "Notice"), row("b", "bot", "ai-team", "Team")]);
  assert.match(m.subject, /1 January 2027: 2 conversations, 1 to follow up/);
  assert.ok(m.html.indexOf("Notice") < m.html.indexOf("Hi &lt;b&gt;")); assert.match(m.html, /10:30 IST/);
});
