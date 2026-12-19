# TaxTalk browser regression test (mock backend)

Runs the real built app in headless Chromium against a **mock Supabase + mock /api**.
It needs no real keys and touches no real data. It exists because several bugs
(identity re-asking, dead-end questions, render crashes) only show up when the
app is actually clicked through.

    npm i -D playwright && npx playwright install chromium     # once
    npm run build:all                                          # writes ../../taxtalk/app and ../../worker/taxtalk-api.js
    # in the repo root, with a .dev.vars holding SUPABASE_URL=https://mock.supabase.co and SUPABASE_ANON_KEY=mock:
    npx wrangler dev --port 8787 &
    node tests/e2e/e2e.cjs A      # A B C E G H I J K  (see header of e2e.cjs)

The worker writes the Supabase URL and key into the app's index.html, so the
mock values in .dev.vars are what point the app at the mock backend.

| Scenario | What it checks |
|---|---|
| A | Client with complete profile: skip prev-ITR → skip AIS → goes to income type, never asks name/PAN/DOB |
| B | Empty identity: asks name → PAN → DOB once, validates date, stores DOB as YYYY-MM-DD, continues |
| C | >3 saved messages → "Welcome back" dialog and what Continue restores |
| E | Full salaried journey with no documents → salary → deductions → TDS update → review screen |
| G | Review screen renders (ComputationCard) and does not claim PAN/name/DOB are missing |
| H | Confirm & send to CA creates the CA-queue entry |
| I | AIS upload containing capital gains is read |
| J | Form 16 upload → deductions, no identity/salary re-ask |
| K | Forced render crash shows the crash screen (not a blank page) |
