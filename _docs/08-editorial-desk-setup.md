# Setting up the editorial desk

Stories dated after 4 December 2026 can only go on the site with two records
that the editorial desk creates: the approver's name and approval time, and
the Worker's YouTube video check. Nobody, human or AI, should write those by
hand. This guide sets up the desk so those records can be made.

One person can be both editor and approver.

**What you need:** your Cloudflare login (the same account that runs the
shop) and a free Clerk account (clerk.com). Do every step on a computer with
this project folder.

**Never paste a secret key into a chat, an email or a project file.** Each one
goes only into the box or command that asks for it.

## Part 1: Create your sign-in in Clerk (about 10 minutes)

1. Go to clerk.com, sign up, and create an application called "ManTech
   Editorial". Choose email sign-in.
2. Clerk starts the app in development mode. Its key begins `pk_test_`, and it
   works with the site as it is today. A production key (`pk_live_`) needs
   extra DNS records for clerk.mant3chmedia.co.za, so leave that for later.
3. In the Clerk dashboard, open **Users → Create user** and add yourself with
   your email address.
4. Turn off public sign-up, so nobody else can create an account. Look for a
   "Sign-up mode" or "Restricted" setting under **Configure** (Clerk moves
   this menu around).
5. Open your user and copy the **User ID**, which starts `user_`. It is not
   secret.
6. Open **API Keys** and note two values:
   - the **Publishable key** (`pk_test_…`), which is public;
   - the **Secret key** (`sk_test_…`), which is private.

## Part 2: Tell the Worker who you are (about 10 minutes)

This updates the same Cloudflare Worker that runs the shop. Your Paystack
keys stay as they are, because secrets survive a redeploy. Do it from the
`main` branch so only these settings change.

1. In `cloudflare-api/wrangler.jsonc`, put your User ID in both lists:

   ```
   "EDITOR_USER_IDS": "user_xxxxxxxx",
   "APPROVER_USER_IDS": "user_xxxxxxxx",
   ```

2. In a terminal opened in the `cloudflare-api` folder, run:

   ```
   npx wrangler secret put CLERK_SECRET_KEY
   ```

   Paste the `sk_test_…` key when asked. It is not shown on screen or saved in
   the project.

3. Check that the database is up to date:

   ```
   npx wrangler d1 migrations list mantech-editorial --remote
   ```

   If it lists any migrations as not yet applied, run
   `npx wrangler d1 migrations apply mantech-editorial --remote`.

4. Deploy the Worker, looking at the dry run first:

   ```
   npx wrangler deploy --dry-run
   npx wrangler deploy
   ```

## Part 3: Turn on the desk page (needs a website deploy)

1. In `js/api-config.js`, set `clerkPublishableKey: "pk_test_…"`. Leave
   `apiBaseUrl` as it is.
2. Run `node scripts/build-site.js`.
3. Put this one file change on `main` and push it, so the live editor page
   picks it up. Do not push a work-in-progress branch for this step if it
   carries other unpublished changes.

## Part 4: Check it works

Open https://www.mant3chmedia.co.za/pages/editor.html and sign in. The desk
should show your role as an approver. If it says you are not authorised, the
User ID in Part 2 does not match your Clerk account.

## Part 5: Publish an approved draft

1. Make a bundle of the drafts to load, for example:

   ```
   node scripts/import-drafts.mjs --only story-id-1,story-id-2 --bundle drafts-bundle.json
   ```

2. In the desk, click **Import drafts**, choose the file and click
   **Import as drafts**.
3. Open each story and click **Check videos with YouTube**. Then read the
   story: it should match exactly the text you approved.
4. **Submit**, **Approve**, then **Publish**. The desk records your name, the
   time and its own video check.
5. On the published story, copy the record under "Add to the website" into a
   file and run:

   ```
   node scripts/import-approved.js file.json
   ```

   This adds the story to `data/articles.js`, runs the validator and rebuilds
   the site. It does not commit, push or deploy.
6. Commit and push to `main`. Only then does the story go live.

See also `cloudflare-api/README.md` for the full Worker setup.
