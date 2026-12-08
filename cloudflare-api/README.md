# Mantech Media API

This is a separate Cloudflare Worker (editorial workflow, Reactions, drafts,
enquiries). The public website remains a static
GitHub Pages site. Its original routes (the editorial and Reactions routes
are described below):

- `POST /api/drafts` — requires a valid Clerk session and an editor user ID
  allowlist; sends source notes to OpenAI and returns a structured,
  unpublished draft.
- `POST /api/advertise` — validates an advertising enquiry, verifies a
  single-use Turnstile token, applies a Cloudflare rate limit and sends the
  enquiry through Resend.
- `GET /health` — returns a minimal health response.

Generated drafts are saved to the editorial desk as Draft when the D1
database is configured, and are never published automatically. The OpenAI Responses request sets
`store: false`, does not use browsing tools, and attaches only the exact
source URLs entered by the editor. Each draft still needs human fact-checking,
editing, a unique ID and a properly licensed image with credit.

## Local checks

From this directory:

```sh
npm install
npm test
npm run typecheck
npx wrangler dev
```

The local Worker uses the rate-limit bindings in `wrangler.jsonc`. Copy
`.dev.vars.example` to `.dev.vars` and add development credentials there if
you want to exercise live provider requests. Never commit `.dev.vars`.

## Configure the services

1. Create a Clerk application for the editorial tool. Create the editor
   account, then disable public sign-up. Add only authorised Clerk user IDs
   to `EDITOR_USER_IDS` in `wrangler.jsonc`.
2. Create a Cloudflare Turnstile widget for `www.mant3chmedia.co.za` and
   local development. Put its public site key in `js/api-config.js`; keep its
   secret key in the Worker secret `TURNSTILE_SECRET_KEY`.
3. Verify a sender domain in Resend. Set `RESEND_FROM_EMAIL` to an address
   on that domain and `ENQUIRY_TO_EMAIL` to the monitored business mailbox.
4. Set Worker secrets without putting them in source control:

   ```sh
   npx wrangler secret put OPENAI_API_KEY
   npx wrangler secret put CLERK_SECRET_KEY
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put TURNSTILE_SECRET_KEY
   ```

5. Set the public Worker URL and Clerk publishable key in
   `js/api-config.js`. These are browser-visible values, not secrets.
6. Confirm `SITE_ORIGINS` in `wrangler.jsonc` lists only the production
   site origin. Local origins (for example `http://localhost:5500`) belong in
   `.dev.vars`, which `wrangler dev` reads and `wrangler deploy` never
   uploads. The same list is used as Clerk's authorized parties.
7. Check that the two numeric rate-limit namespace IDs are unique in your
   Cloudflare account. The configured limits are five draft requests and
   three enquiry submissions per minute. Cloudflare's Worker rate-limit
   bindings are approximate and local to each Cloudflare location; they are
   not a strict worldwide quota.

The default model is `gpt-6.1-sol`. The direct OpenAI provider uses the
Responses API. To change the model, update `OPENAI_MODEL` and confirm the new
model is available to the OpenAI API key.

Clerk's hosted frontend domain is derived from the publishable key. If you
configure a custom Clerk domain, update the corresponding `script-src`,
`connect-src`, `img-src` and `frame-src` hosts in `pages/editor.html`.
If you use a custom Worker domain instead of `workers.dev`, add that exact
host to `connect-src` in `pages/advertise.html` and `pages/editor.html`.

## Deploy separately

From this directory, review the dry run before deployment:

```sh
npx wrangler deploy --dry-run
npx wrangler deploy
```

After deployment, set `apiBaseUrl` in the website's `js/api-config.js` to the
Worker origin. Deploy the static website separately to GitHub Pages. Do not
enable the online enquiry button until the Worker, Turnstile widget,
Cloudflare secrets, Clerk allowlist, Resend sender and browser configuration
are all in place.

## Editorial database and Reactions (Cloudflare D1)

The editorial workflow and ManTech Reactions store data in a D1 database
bound as `EDITORIAL_DB`. Migration `migrations/0001_editorial_and_reactions.sql`
only creates new tables; `migrations/0002_video_requirement.sql` adds two
columns (`video_check_json`, `video_exception_json`) for the mandatory-video
rule. Apply both before deploying this version of the Worker.

```sh
npx wrangler d1 create mantech-editorial          # paste database_id into wrangler.jsonc
npx wrangler d1 migrations apply mantech-editorial --local
npx wrangler d1 migrations apply mantech-editorial --remote   # after review
npx wrangler secret put REACTION_HASH_SECRET      # 32+ random characters
```

- `EDITOR_USER_IDS`: Clerk user IDs that may research, draft, edit and submit.
- `APPROVER_USER_IDS`: Clerk user IDs that may also request changes, approve,
  reject and publish. Keep this list to the human editors who sign off.
- `SITE_URL`: the public site; Reactions accept only story IDs listed in its
  `/data/article-ids.json`.
- `REACTION_LIMITER`: 20 reaction changes per minute per IP address.

Editorial routes (all require a Clerk session on the allowlists):
`GET /api/editorial/me`, `GET|POST /api/editorial/articles`,
`GET|PUT /api/editorial/articles/:id`,
`POST /api/editorial/articles/:id/transition` (`submit`, `request_changes`,
`approve`, `reject`, `publish`, `reopen`, `start_drafting`),
`POST /api/editorial/articles/:id/comments`,
`GET /api/editorial/articles/:id/export` (published stories only),
`POST /api/editorial/articles/:id/video-check` (checks every video block with
YouTube oEmbed and stores the result for the current revision),
`POST /api/editorial/articles/:id/video-exception` (approvers only;
`{ "grant": true|false, "revision": n, "note": "searches made…" }`).

Mandatory video: submit, approve and publish re-run the video check live and
are refused unless every video verifies (exists, embedding enabled, channel
and title match the block) or, for a story with no video, an approver has
granted a logged exception. Verification is recorded only by the Worker; a
client cannot send it. The Worker makes outbound requests to
`www.youtube.com/oembed` for this; if YouTube cannot be reached the check
fails closed.

Reactions: `GET|PUT /api/reactions?article=<id>` with an anonymous
`X-Reaction-Voter` token; only an HMAC of the token is stored.

After deploying, set `apiBaseUrl` in `js/api-config.js` and run
`node scripts/build-site.js` so the article pages' Content-Security-Policy
allows the API origin. Reactions stay hidden until then.

## Library shop: Paystack checkout

Routes (see `src/shop.js`):

- `POST /api/shop/checkout` `{ slug, email }`: creates a pending order and
  returns Paystack's `authorizationUrl`. The price comes from the published
  catalogue (`SITE_URL/data/library.json`), including a running launch
  offer, and only for publications with `"checkout": "paystack"`.
- `POST /api/shop/confirm` `{ reference }`: asks Paystack's verify API and,
  once the payment succeeded with the exact amount and currency, marks the
  order paid, emails the buyer their link (and the editor a notice) once,
  and returns the download link. Called by `/library/checkout/`.
- `POST /api/shop/paystack-webhook`: Paystack's notification. It only tells
  the Worker which order to check; nothing is delivered until the verify
  API agrees. The classic `x-paystack-signature` is checked when present.
- `GET /api/shop/download?reference=…&token=…`: streams the full PDF from
  the private R2 bucket. Links last 30 days and 10 downloads.

Set up (test mode first; nothing here is needed for the email-order button,
which keeps working until the shop API is configured):

1. Apply the orders table: `npx wrangler d1 migrations apply mantech-editorial --remote`
   (needs the real `database_id` in `wrangler.jsonc`).
2. Create the private bucket and upload the full book (never into the site repo):
   ```sh
   npx wrangler r2 bucket create mantech-library-private
   npx wrangler r2 object put mantech-library-private/grow-your-letter.pdf --file "C:\path\to\Grow-Your-Letter.pdf" --remote
   ```
3. Secrets (each command asks for the value privately):
   ```sh
   npx wrangler secret put PAYSTACK_SECRET_KEY      # sk_test_… now, sk_live_… after approval
   npx wrangler secret put DOWNLOAD_TOKEN_SECRET    # 32+ random characters
   npx wrangler secret put RESEND_API_KEY           # optional: also email buyers a copy of the link
   ```
   (optional, with `RESEND_FROM_EMAIL` in `wrangler.jsonc`). Without it, buyers simply download on the order page.
4. Deploy the Worker, then put its URL in `js/api-config.js` (`apiBaseUrl`).
5. In Paystack (Settings → API Keys & Webhooks) set the webhook URL to
   `https://<your-worker>.workers.dev/api/shop/paystack-webhook`.
6. Checkout is on for a book when its record has `"checkout": "paystack"`
   in `data/library.json` (with the editor's approval), then rebuild the site.
7. Test with Paystack's test cards. Going live = replace the secret with the
   `sk_live_` key; no code change.
