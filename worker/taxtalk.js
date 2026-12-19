// TaxTalk, the ITR filing app, at /taxtalk/app/ (the /taxtalk page itself stays a plain static page).
//   /taxtalk/app/*         the built app (taxtalk/app/, made by apps/taxtalk: npm run build)
//   /taxtalk/api/<name>    its server functions (worker/taxtalk-api.js, made by npm run build:api)
// Everything runs on Cloudflare: D1 database TAXTALK_DB, R2 bucket TAXTALK_DOCS, sign-in on this
// worker (secret TAXTALK_AUTH_SECRET) and Claude through ANTHROPIC_API_KEY. No Supabase, no Vercel.
// Until TAXTALK_AUTH_SECRET is set, /taxtalk/app/ sends people to the older Vercel copy, so the
// button on the TaxTalk page never leads to a broken app.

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
  return new Response(shell.body, {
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
  return Boolean(env.TAXTALK_AUTH_SECRET && env.TAXTALK_DB && env.TAXTALK_DOCS);
}
