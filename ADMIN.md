# Admin panel

Sign in at **https://rbshah.co.in/admin/** to:

- **Enquiries**: every form sent from the website, with its service, type, page and source. Set the status, who is
  following up and the next follow-up date, add notes, add phone or WhatsApp enquiries by hand, and download a CSV.
  The email still arrives as before.
- **Visitors**: visits, views per page, average time on a page, WhatsApp, call, email and booking taps, and where
  visitors came from. Browsers that have signed in here are not counted. TaskHub and the TaxTalk app are not counted.
- **Blog posts**: write, schedule, edit and delete posts. They appear at /insights/<address>, at the top of the
  blog list, on the home page's "Latest posts" and in the sitemap on their publish date. Drafts and scheduled
  posts can be previewed while signed in. Images can be uploaded (PNG, JPG, WebP or GIF, up to 3 MB).
- **Services**: add, edit, reorder or remove services and groups on /services. "Undo all changes" puts the
  original list back.
- **Prices**: change the fee ranges on the US tax fee estimator (/us-tax-quote).

Changes show on the site within about a minute.

## One-time setup (Cloudflare dashboard)

1. Workers & Pages > **rbs2-0** > Settings > Variables and secrets > Add > type **Secret**,
   name `ADMIN_PASSWORD`, value: a long password. Save and deploy.
2. The content store is the KV namespace **rbs-site-content**, bound as `CONTENT` in wrangler.jsonc.
   It already exists in the account.

To change the password, edit the secret; everyone signed in is signed out.
Eight wrong passwords from one connection lock sign-in for 15 minutes.

## How it works

- `worker/admin.js`: sign-in (signed, HttpOnly cookie for 12 hours) and the `/api/admin/*` API.
- `worker/track.js`, `admin/track.js` and the counting code in `assets/site.js`: enquiries and visitors. Kept in the D1
  database **rbs-site** (bound as `SITE_DB`), whose tables are created on first use. No cookies and no IP addresses;
  page views and clicks are deleted after 13 months, enquiries only when you delete them. The privacy section of
  policies.html describes this, so change both together. Branch previews have no database and record nothing.
- `worker/blog.js`: posts are rendered inside the layout of an existing static post, so header, footer and
  styles always match. Post HTML is cleaned on save (no scripts, styles or unsafe links).
- `worker/site.js`: the home page, /insights, /services, /us-tax-quote and /sitemap.xml add the admin content.
  If nothing has been changed in the admin, they are served exactly as in the repository.
- `admin/`: the panel itself (plain HTML, CSS and JavaScript), only served after sign-in.

## RBGPT (the help chat)

- The window and 3D character are `assets/chat.js`, `assets/chat.css` and `assets/rbgpt-character.js` (built from `apps/rbgpt/character.js`). Her model and pictures are in `assets/rbgpt/`, made from Microsoft's Rocketbox library (MIT licence, keep `LICENSE.txt` there) as described in `apps/rbgpt/convert/README.md`.
- Answers to typed questions come from `worker/chat.js`: Cloudflare Workers AI, free up to 10,000 neurons a day (about 250
  answers). The model may use only `assets/tools/rbgpt-answers.json` and the site's pages, and a reply with a figure that
  is not in them is dropped. When the AI is off or the allowance is used up, the ready answers in that file are used.
- To change a ready answer, edit `assets/tools/rbgpt-answers.json`. After adding or renaming pages, run
  `npm install && npm run index` in `apps/rbgpt` and commit `worker/chat-index.json` (new pages are found by address until then).
- Chats are saved in the `rbs-site` D1 database (`chat_log`) for 90 days. Each morning at 9 India time the previous day's
  chats are emailed to taxation@rbshah.co.in, with hourly retries until noon. Days without chats send nothing.
  It uses the same `RESEND_API_KEY` or `BREVO_API_KEY` as TaxTalk. Optional variables: `CHAT_EMAIL_TO`, `CHAT_EMAIL_FROM`, `CHAT_MODEL`.
- Tests: `npm test` in `apps/rbgpt`.
