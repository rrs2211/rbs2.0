# v31.5 — fixes found by running the real app in a browser

Every item below was reproduced against the previously delivered zip (v31.4) and
verified fixed with tests/e2e (see tests/e2e/README.md).

## Fixed
- **"I don't have AIS" re-asked name / PAN / DOB** even when the profile had them,
  then looped back to the AIS prompt. Now: profile → documents read so far → ask only what is missing,
  and continue to income type (never back to AIS).
- **Final review screen crashed to a blank page** (`lang is not defined` in ComputationCard).
- **AIS / Form 26AS containing capital gains failed to read** (`c is not defined` in processAISData).
- **Gross-salary and "Update TDS" questions were dead ends** — the answer was accepted on screen
  but never processed. Both now work. With no Form 16 and no AIS, "Skip" now asks for the salary
  instead of silently using ₹0 (button relabelled accordingly).
- **Review screen told every client "PAN missing / Name not entered / DOB missing"** — KYC data was never
  passed to the completeness check.
- **ITR-2 JSON generation always threw** (`buildScheduleCGTableE` was not imported in itrJson.js).
- Free-text chat crashed when the AI returned an employer name/TAN (`setEmpName` undefined).
- DOB typed in chat is validated (rejects 31/02, future dates) and stored as YYYY-MM-DD like the KYC screen
  (it was stored as typed, e.g. 25/12/1985, which is not valid in the ITR JSON).
- Removed a dead duplicate `handleFreeChat` and the dead legacy `manual_*` identity chain.

## Added
- Crash screen (ErrorBoundary) instead of a blank page on any future render error.
- Small build-version stamp (v31.5) next to the logo and on the crash screen — PWA caching can keep old
  bundles alive on phones, so this shows which build is really running.
- tests/e2e browser regression suite (mock backend).

## Known gaps (not changed here)
- ITR-3 JSON generation is still not implemented (generateITRJson throws for ITR-3).
- src/lib/itr3Validation.js is not yet wired in and has not been reconciled with the CBDT PDF.
- "Continue where I left off" restores only the user's own earlier messages (AI replies and entered figures
  are not persisted); "Start a fresh return" does not create a new return.
