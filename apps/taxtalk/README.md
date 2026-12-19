# TaxTalk (v31.5)

The ITR filing app of RB Shah & Associates, served by this website at
**https://rbshah.co.in/taxtalk/app/** (installable as a phone app from there).

- `src/` the React app. `npm run build` writes it to `../../taxtalk/app/` (served as static files).
- `api/` the server functions, in their original Vercel `handler(req, res)` form.
  `npm run build:api` bundles them, through `api/worker-entry.js`, into `../../worker/taxtalk-api.js`,
  which the site worker (`worker/taxtalk.js`) runs at `/taxtalk/api/<name>`.
- `npm run build:all` does both. Commit the two generated outputs with the source.
- `supabase/` the database schema and migrations (run them in the Supabase SQL editor).
- `tests/e2e/` browser regression suite against a mock backend (see its README).

This folder is listed in `.assetsignore`, so none of it is published on the website.

Settings the worker needs (Cloudflare: Workers & Pages > rbs2-0 > Settings > Variables and secrets),
the same values TaxTalk had on Vercel: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`ANTHROPIC_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`.
Until `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set, /taxtalk/app/ redirects to the old Vercel copy.
