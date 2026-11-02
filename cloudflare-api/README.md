# Mantech Media API

This is a separate Cloudflare Worker. The public website remains a static
GitHub Pages site. The Worker has two routes:

- `POST /api/drafts` — requires a valid Clerk session and an editor user ID
  allowlist; sends source notes to OpenAI and returns a structured,
  unpublished draft.
- `POST /api/advertise` — validates an advertising enquiry, verifies a
  single-use Turnstile token, applies a Cloudflare rate limit and sends the
  enquiry through Resend.
- `GET /health` — returns a minimal health response.

Drafts are not stored or published. The OpenAI Responses request sets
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
6. Confirm `SITE_ORIGINS` in `wrangler.jsonc` exactly lists the production
   site origin and the local development origin you use. Keep the matching
   Clerk authorized-party origins in sync.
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
