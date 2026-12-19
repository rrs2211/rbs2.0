// TaxTalk, the ITR filing app, at /taxtalk/app/ (the /taxtalk page itself stays a plain static page).
//   /taxtalk/app/*         the built app (taxtalk/app/, made by apps/taxtalk: npm run build)
//   /taxtalk/api/<name>    its server functions (worker/taxtalk-api.js, made by npm run build:api)
// The app's public Supabase URL and anon key are written into its index.html from the worker
// settings, so nothing secret or environment-specific is baked into the build.
// Until SUPABASE_URL and SUPABASE_ANON_KEY are set on this worker, /taxtalk/app/ sends people
// to the older Vercel copy, so the button on the TaxTalk page never leads to a broken app.

import { handleTaxTalkApi } from "./taxtalk-api.js";

const VERCEL_APP = "https://taxtalk-five.vercel.app/";
const APP = "/taxtalk/app/";

export async function taxtalk(request, env, url) {
  const p = url.pathname;

  if (p.startsWith("/taxtalk/api/")) {
    const name = p.slice("/taxtalk/api/".length);
    // Same-origin only: the app is the one caller.
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return Response.json({ message: "Forbidden" }, { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204 });
    if (!ready(env)) return Response.json({ message: "TaxTalk is not set up on this server yet" }, { status: 503 });
    return handleTaxTalkApi(request, env, name, url.origin);
  }

  if (p === "/taxtalk/app") return Response.redirect(`${url.origin}${APP}${url.search}`, 301);

  // Files with an extension are the built assets (JS, CSS, icons, sw.js, manifest, legal pages).
  const last = p.slice(APP.length).split("/").pop();
  if (last.includes(".") && last !== "index.html") return env.ASSETS.fetch(request);

  // Everything else is the single-page app shell.
  if (!ready(env)) return Response.redirect(VERCEL_APP, 302);
  const shell = await env.ASSETS.fetch(new Request(`${url.origin}${APP}`, request));
  if (!shell.ok) return shell;
  const config = JSON.stringify({ supabaseUrl: env.SUPABASE_URL, supabaseAnonKey: env.SUPABASE_ANON_KEY })
    .replace(/</g, "\\u003c");
  const html = (await shell.text()).replace(
    "<!--taxtalk-config-->",
    `<script>window.__TAXTALK_CONFIG__=${config}</script>`
  );
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    },
  });
}

function ready(env) {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);
}
