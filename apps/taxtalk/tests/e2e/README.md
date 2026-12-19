# TaxTalk browser regression test

Runs the real built app in headless Chromium against the real site worker
(`wrangler dev`, with a local D1 database and R2 bucket). Only the AI calls
(extract, chat) are mocked, so no Anthropic key is needed and no real data is touched.

    npm i -D playwright && npx playwright install chromium     # once
    npm run build:all
    # in the repo root, a .dev.vars with:
    #   TAXTALK_AUTH_SECRET=<any 32+ character string>
    #   TAXTALK_ADMIN_EMAILS=ca@example.com
    npx wrangler dev --port 8787 &
    node tests/e2e/e2e.cjs A      # A B C E G H I J K  (see header of e2e.cjs)

Each run signs up a fresh client account, and seeds its profile and return through the API.

| Scenario | What it checks |
|---|---|
| A | Client with complete profile: skip prev-ITR → skip AIS → goes to income type, never asks name/PAN/DOB |
| B | Empty identity: asks name → PAN → DOB once, validates date, stores DOB as YYYY-MM-DD, continues |
| C | >3 saved messages → "Welcome back" dialog and what Continue restores |
| E | Full salaried journey with no documents → salary → deductions → TDS update → review screen |
| G | Review screen renders (ComputationCard) and does not claim PAN/name/DOB are missing |
| H | Confirm & send to CA creates the CA-queue entry (checked in D1) |
| I | AIS upload (stored in R2) containing capital gains is read |
| J | Form 16 upload → deductions, no identity/salary re-ask |
| K | Forced render crash shows the crash screen (not a blank page) |
