# TaxTalk (v31.5)

The ITR filing app of RB Shah & Associates, served by this website at
**https://rbshah.co.in/taxtalk/app/** (installable as a phone app from there).
Everything runs on Cloudflare, inside the site's `rbs2-0` worker:

| Piece | Where |
|---|---|
| App (React PWA) | `src/`, built to `../../taxtalk/app/` (static files) |
| Database | Cloudflare D1 `taxtalk` (binding `TAXTALK_DB`). Tables: `server/schema.js`, created automatically |
| Access rules (who sees what) | `server/db.js` (ported from the old Supabase row-level security) |
| Sign-in | `server/auth.js`: email + password, sessions signed with `TAXTALK_AUTH_SECRET` |
| Documents | R2 bucket `taxtalk-documents` (binding `TAXTALK_DOCS`), via short-lived signed links |
| Password-reset email | Resend free tier (`RESEND_API_KEY`), or Brevo free tier (`BREVO_API_KEY`) |
| AI (reading Form 16 / AIS, chat) | Anthropic API, key `ANTHROPIC_API_KEY` |

`src/lib/cfclient.js` gives the app the same `supabase.from(...)` / `supabase.auth` calls it was
written against, so the screens did not change; queries go to `/taxtalk/api/db`.
`api/` holds the AI and document handlers in their original `handler(req, res)` form;
`api/worker-entry.js` runs them on the worker.

## Build
    npm install
    npm run build:all     # app → ../../taxtalk/app, server → ../../worker/taxtalk-api.js
Commit both generated outputs with the source (Workers Builds does not run npm here).
`npm run db:schema` rewrites `server/d1/schema.sql` from `server/schema.js` (reference copy).

## Worker settings (Cloudflare: Workers & Pages > rbs2-0 > Settings > Variables and secrets)
- `TAXTALK_AUTH_SECRET` (secret, required): a long random string. Changing it signs everyone out.
- `ANTHROPIC_API_KEY` (secret, required for document reading and chat).
- `TAXTALK_ADMIN_EMAILS` (text, optional): comma-separated emails that become CA admins when they sign up.
- `TAXTALK_MODEL` (text, optional): Claude model id; default `claude-sonnet-4-6`.
- `RESEND_API_KEY` (secret): free Resend account, domain rbshah.co.in verified there. Sends password-reset emails.
- `TAXTALK_EMAIL_FROM` (text, optional): sender for reset emails; default `no-reply@<site domain>`.
Until `TAXTALK_AUTH_SECRET` is set, /taxtalk/app/ redirects to the old Vercel app.

## Test
See `tests/e2e/README.md`: the browser suite runs against `wrangler dev` with a local D1 and R2.

This folder is listed in the site's `.assetsignore`, so none of it is published on the website.
