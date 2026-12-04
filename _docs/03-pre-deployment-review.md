# Mantech Media: pre-deployment independent review

Date: 2026-12-04. Scope: the uncommitted working tree on `main` (last commit
251dcd2). This was a QA pass. No articles were written and no features were
added. Nothing was committed, pushed or deployed. No DNS, hosting, Cloudflare,
Clerk or MailerLite settings were touched.

The review changed three things:

- **A defect fix in `cloudflare-api/src/index.js`**, with a regression test.
  See section 6.
- **Two factual corrections to `_docs/02-implementation-and-adsense-report.md`**:
  there are 15 TechCentral images, not 12, and the 4 Apple images are
  Apple Newsroom press images, not product-page images.
- **This document.**

"Verified" in this document means a check was actually run. Each item says how
it was run. Anything that could not be run is listed as untested.

---

## 1. Verified and ready

| Area | What was run | Result |
|---|---|---|
| Data validation | `node validate-articles.js` | 25 articles, **0 errors**, 51 warnings (thin copy, unverified images, overlapping sources; see sections 2 and 3) |
| Build | `node scripts/build-site.js` | 25 article pages, 9 category pages. The other 10 categories stay hidden until they have 2 or more stories (football and its subcategories, robotics, ev-mobility) |
| Worker tests | `cd cloudflare-api && npm test` | **28/28 pass** |
| Worker types | `npx tsc --noEmit` | clean |
| Article pages (all 25) | script parsed each generated `articles/<id>/index.html` against `data/articles.js` | see the list below |
| Sitemap | script resolved every `<loc>` to a file | see the list below |
| AdSense verification meta | every public HTML file scanned (48) | present in `<head>` of all 48, never in `<body>`. No ad script is loaded yet |
| Category pages | count of story cards vs the "N stories" label | all 9 match |
| Internal links | every local `href`/`src` in 48 HTML files (2,937 links) | **0 broken** |
| Structured data | every JSON-LD block (70) parsed | all valid JSON with `@context` |
| Video embed restriction | malicious inputs fed to the renderer (`"><script>` ID, a non-YouTube provider, a `javascript:` channel URL) | 0 iframes and no injected markup. Only a valid 11-character YouTube ID renders, as a click-to-load `youtube-nocookie` figure. `frame-src` for YouTube appears only on pages that have a video. The editorial schema also rejects raw `embed`/iframe HTML and non-HTTPS URLs (unit test) |
| `ads.txt` | file contents | `google.com, pub-3879026011895933, DIRECT, f08c47fec0942fa0`, which matches the meta publisher ID |
| `robots.txt` | file contents | allows crawling and points to the sitemap |
| GitHub Pages setup | files inspected | `CNAME` = `www.mant3chmedia.co.za`. No `.nojekyll` and no workflow, so it is a branch deploy with Jekyll, and `_docs/` and `_editorial/` are **not published**. Root `404.html` exists |
| Mobile and desktop layout | headless Chrome screenshots of home, article, category and policy pages, including a 375px iframe | no overflow after the category headline fix made during implementation |
| Editorial approval security | 52 direct HTTP checks against the real Worker with real Clerk JWT verification (section 6) | **52/52 pass** |

The article-page checks found the following on all 25 pages:

- **Metadata:** a unique `<title>` and meta description, both matching the data.
- **Canonical:** exactly one, equal to `https://www.mant3chmedia.co.za/articles/<id>/`, with a matching `og:url`.
- **Structured data:** `NewsArticle` with the correct headline, dates, image and citations.
- **Breadcrumbs:** a `BreadcrumbList` matching the visible breadcrumbs (Home, Category, Story).
- **Content:** every paragraph, heading and source is present in the static HTML, so the story reads without JavaScript. There is no paragraph from another story.
- **Page structure:** a single `<h1>` and no `noindex`.
- **Image credit:** shown under the image.

The sitemap checks found:

- **44 URLs**, with no duplicates.
- Every URL exists, has a self-referencing canonical and has no `noindex`.
- The public HTML files not in the sitemap are correctly excluded: `404.html`, the legacy `pages/article.html` and `pages/category.html`, and `pages/editor.html`.

Not tested here, and needing real services: live D1, Clerk sign-in in a
browser, OpenAI drafting, Resend email, Turnstile, MailerLite and the deployed
Worker. The live site has not changed: `ads.txt` returns 404 until this is deployed.

---

## 2. Issues that must be fixed before deployment

Only one of these is a code defect, and it has already been fixed. The others
are content or rights problems that only the editor can resolve. None of them
can be fixed safely by an AI agent without your approval.

### 2.1 Fixed: invalid sign-in tokens returned 503 instead of 401
- **Impact:** in the Worker, every expired, malformed or forged Clerk token
  produced "service unavailable" (503). Security was not weakened, because
  access was still refused. But editors with an expired session saw an outage
  message instead of "sign in again", and monitoring would have reported
  outages that were really bad tokens. The defect predates this project.
- **Cause:** Clerk's `TokenVerificationError` keeps `error.name === "Error"`, so
  the check `errorName === "TokenVerificationError"` never matched.
- **Resolution (done):** errors are now classified by Clerk's `reason` code.
  Real outages (JWKS cannot load, secret key invalid) still return 503;
  everything else returns 401 `invalid_session`. A regression test was added.

### 2.2 22 images have unverified usage rights (copyright exposure)
- **Impact:** 22 of 25 stories hot-link photos that Mantech Media has no
  recorded right to use. Two are Reuters agency photos, which are licensed
  commercially. Displaying them next to AdSense ads is the most concrete legal
  and AdSense-policy risk in the site. Hot-linking also means the images can
  vanish or be swapped by the host at any time.
- **Resolution:** replace or clear each image before deployment, or accept the
  risk explicitly. The register is below.

| Story | Image host / credit | Recommended action |
|---|---|---|
| tesla-roadster-flying-claim | Tesla handout via Reuters, on CBS servers | Replace (or use Tesla's own press-site image under its terms) |
| intel-earnings-bottlenecks | Anna Wang/**Reuters** via TechCentral | Replace: licensed agency photo |
| google-search-ai-earnings | **Reuters** via TechCentral | Replace: licensed agency photo |
| binance-6-billion-security-lesson | TechCentral bitcoin illustration | Replace |
| starlink-ads-surveillance | TechCentral Starlink photo | Replace |
| iphone-duo-folding-screen-repairs | TechCentral Galaxy Z Fold image (same file as the next row) | Replace |
| foldable-phone-repairability | TechCentral Galaxy Z Fold image (same file as the previous row) | Replace |
| south-africa-3g-switch-off-devices | TechCentral mast photo | Replace |
| satellite-to-phone-spectrum-sa | TechCentral photo of Dejan Kastelic | Replace, or use a Vodacom press image |
| datatec-ai-supercycle | TechCentral data-centre image (same file as the next row) | Replace |
| lumi-compute-access-south-africa | TechCentral data-centre image (same file as the previous row) | Replace |
| jse-ai-agent-controls | TechCentral JSE image (same file as the next row) | Replace |
| vodacom-ai-and-enterprise-controls | TechCentral JSE image (same file as the previous row) | Replace (or remove the story; see 3.2) |
| south-africa-national-ai-policy | TechCentral photo of Benjamin Rosman | Replace, or ask Wits for a press photo |
| icasa-biometric-sim-proposal | TechCentral SIM-card image | Replace |
| polymarket-sa-mayor-markets | TechCentral image | Replace |
| macbook-pro-m6-local-ai | Apple Newsroom press image | Check Apple Newsroom media terms, then set `press-use`; self-host under `/assets/` |
| apple-creator-studio-ai-tools | Apple Newsroom press image | As above |
| imac-m6-siri-ai | Apple Newsroom press image | As above |
| ipad-mini-oled-ai | Apple Newsroom press image | As above |
| mistral-large-4-open-weight | mistral.ai site hero | Check Mistral's press kit or ask; otherwise replace |
| nyiko-tut-humanoid-robot | Tshwane University of Technology | Ask TUT for permission (universities usually agree with credit) |

The 3 Pexels images (`stock-licence`) are fine. One of them is used by both
`memory-crunch-phone-prices` and `samsung-memory-record-profit`.

The register counts 15 TechCentral stories but only 13 distinct TechCentral
files: one image is shared between two stories, and so are two others.

### 2.3 Image alt text is the headline on every story
- **Impact:** all 25 pages use the headline as the image `alt`, because the
  data has no `imageAlt` field. This is an accessibility weakness, not
  misleading content. It is also a mild SEO weakness.
- **Resolution:** add a short factual `imageAlt` per story when the images are
  replaced. The renderer would need a one-line change to prefer `imageAlt`. That
  change was not made, because this is a QA stage.

---

## 3. Issues requiring my decision

### 3.1 The 26 old article URLs (now soft 404s)
Until commit 9e63653 (31 October), 26 stories lived at
`/pages/article.html?id=<id>` and were in the sitemap. They now show "story not
found" with HTTP 200 and `noindex`.

All 26 are recoverable from git, but none is worth restoring. Every version was
thin (144–259 words, 0–2 sources). The IDs also did not match the content: for
example, `iphone-17-pro-review` held an "iPhone 18 Pro" story. Most IDs held an
unsourced August article and then a different, October one. Only one has a
genuine replacement on the current site.

| Old `?id=` | Last subject (October version) | Replacement now on site | Recommended handling |
|---|---|---|---|
| ai-changing-software-development | Mistral Large 4 | **mistral-large-4-open-weight** | Forward to `/articles/mistral-large-4-open-weight/` |
| iphone-17-pro-review | iPhone 18 Pro camera/ecosystem | none | Gone (soft 404) |
| iphone-air-thinnest-iphone | Apple ecosystem | none | Gone |
| macos-tahoe-apple-intelligence | macOS 27 and Apple Intelligence | none | Gone |
| apple-watch-lineup-explained | Watch S12 / Ultra 4 / AirPods 5 | none | Gone |
| ipad-pro-m5-laptop-replacement | Final Cut Camera / iPadOS 27 | none | Gone |
| macbook-pro-m5-pro-max-review | Mac mini M6 vs Mac Studio M5 | none (the M6 MacBook Pro story is a different product) | Gone |
| galaxy-s26-what-we-know | Galaxy Tab S12 / SmartTag3 | none | Gone |
| windows-laptops-2026-buying-guide | Windows 11 2026 update | none | Gone |
| pixel-10-whats-new | Pixel 11 / Pixel Drop | none | Gone |
| how-to-choose-a-laptop-2026 | smart glasses 2026 | none | Gone |
| business-case-patient-product-development | AI spending returns | none | Gone |
| operating-playbook-rebuild | Samsung $1B Helix | none | Gone |
| cost-of-technical-hiring-2026 | Ghost $3,499 AI computer | none | Gone |
| subscription-fatigue-saas | Mistral €3B funding round | none (different event from Large 4) | Gone |
| startups-staying-private-longer | Amazon $1B data-centre pledge | none | Gone (it duplicated the next-but-one row) |
| sa-ai-adoption-execution | SA firms' AI returns | none | Gone |
| sa-tech-teams-global-ambitions | Meta smart glasses in SA | none | Gone |
| sa-fibre-and-founders | SA right-to-repair guidelines | none (foldable repair stories are a different subject) | Gone |
| sa-early-stage-founders-playbook | FNB crypto trading | none | Gone |
| sa-startup-funding-landscape-2026 | Wits BlockFix hackathon | none | Gone |
| windows-11-26h2-fall-update | OpenAI ChatGPT watermarks in EU | none | Gone |
| startup-studios-quiet-return | AI-agent startups and trust | none | Gone |
| on-device-ai-privacy | Norway smart-glasses proposal | none | Gone |
| data-centres-power-grid-problem | Amazon $1B pledge backlash | none | Gone |
| lagos-life-viral-browser-game | Lagos Life, 2M players (only in commit 1cad3de) | none | Gone |

**GitHub Pages limits.** All 26 URLs are the same file with a different query
string. GitHub Pages therefore cannot return a 301, a 404 or a 410 for them. The
only server-side option is to put Cloudflare in front of the site (proxied DNS
plus Redirect Rules or a Worker), which would return a real 410 or 301. That is a
DNS/hosting change, and it needs your permission.

**Options:**
- **A (no infrastructure change; recommended):** keep the current `noindex`
  soft 404 for 25 of them and add one client-side forward for
  `ai-changing-software-development`. Google drops `noindex` URLs within weeks.
  None of the 26 is redirected to the homepage.
- **B:** proxy through Cloudflare and return a 410 for the 25 and a 301 for the
  one.

Either way, no old URL should be forwarded to an unrelated story or to the
homepage.

### 3.2 Three pairs of near-duplicate stories
These read as repackaged content, which is the main AdSense "low value" signal
(see section 5).

| Pair | Overlap | Recommendation |
|---|---|---|
| `jse-ai-agent-controls` (business) / `vodacom-ai-and-enterprise-controls` (south-africa) | Same single TechCentral source, the same JSE development and the same image. The second ID mentions Vodacom, but the story is about the JSE | Keep `jse-ai-agent-controls`, merge anything distinct into it, and unpublish the other with a forward to it |
| `iphone-duo-folding-screen-repairs` (apple) / `foldable-phone-repairability` (devices) | Same TechCentral article, the same image, and overlapping subject matter (foldable repair costs in SA) | Merge into one buyer's guide, or rewrite so that one is the Apple defect story and the other a general repair guide with its own sources |
| `memory-crunch-phone-prices` (devices) / `samsung-memory-record-profit` (business) | Both sources are shared (TechCentral/Reuters and Samsung guidance), as is the image | Merge, or clearly separate the angles (consumer prices vs Samsung results) with distinct sources |

Under `CLAUDE.md`, unpublishing or rewriting a live story needs your explicit
approval of the exact text, so none of this has been done.

### 3.3 Whether to deploy now with thin content
All 25 stories are 156–229 words in the generated pages, against a validator
guideline of 350. The trust pages and the structure are ready; the content
volume is not. Deploying improves the site you already have live, so it is
better than not deploying. But applying for AdSense before the content work is
done is likely to be refused (section 5).

---

## 4. External configuration still required

None of these were done, and none of the credentials were invented. They are
needed before the Worker's new features work in production.

1. **D1:** run `wrangler d1 create`, then put the real ID in place of
   `REPLACE_WITH_D1_DATABASE_ID` in `wrangler.jsonc`. Then apply
   `migrations/0001_editorial_and_reactions.sql` with
   `wrangler d1 migrations apply --remote`. Until then, `wrangler deploy` fails
   safely on the placeholder.
2. **Secrets** (`wrangler secret put`): `CLERK_SECRET_KEY`, `OPENAI_API_KEY`
   (only if AI drafting is used), `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY` and
   `REACTION_SALT` (a long random value).
3. **Role variables:** `EDITOR_USER_IDS` and `APPROVER_USER_IDS`, set to real
   Clerk user IDs. An approver must be a human account.
4. **Production `SITE_ORIGINS`:** remove the localhost origins (see 6.2).
5. **Clerk:** set the production instance's allowed origins to the live domain,
   and check that the publishable key in `pages/editor.html` belongs to that
   instance.
6. **Rate limiting:** the `REACTION_LIMITER` binding needs Workers rate
   limiting on the account. Optionally add a Cloudflare WAF rate rule on
   `/api/*`.
7. **MailerLite:** confirm that the form and group used by the newsletter
   signup exist and that double opt-in is enabled.
8. **AdSense:** after deployment, check in AdSense that the site verifies via
   the meta tag and that `ads.txt` is found at the domain root.
9. **Search Console:** submit `/sitemap.xml`. Use "Removals" only if you choose
   option A in 3.1 and want the old URLs out faster.

---

## 5. AdSense readiness assessment

This is an assessment, not a prediction. Only Google can approve the site.

**In place (verified in the generated output):**
- **Publisher verification:** the meta tag is in `<head>` on every public page, and `ads.txt` is correct.
- **Trust pages:** About, Contact, Privacy (including the advertising and cookies wording), Editorial Policy, Corrections and Advertising Disclosure, all linked from every footer.
- **Pages:** a static, crawlable page for each story, plus canonical URLs, a complete sitemap, valid structured data, no broken internal links and a custom 404.
- **Low-value pages:** empty categories are hidden and `noindex`ed.
- **Content integrity:** sources are cited on every story, there are no fabricated rankings, and Trending is a list of editor picks labelled as such.

**Still likely to cause a "low value content" refusal:**
- **Volume and depth.** There are 25 stories of 156–229 words each. Many are
  essentially a summary of one TechCentral article, and 16 rely on a single
  source. Reviewers look for original reporting, analysis or explanation that
  is not available at the source.
- **Duplicates.** The three overlapping pairs in 3.2 make the site look padded.
- **Image rights.** Agency and publisher photos are hot-linked (2.2).
- **Narrow date range.** All the stories date from the last few weeks, and the
  older archive was removed.

**Recommendation:** deploy the structural work. Then, before applying:
- resolve 2.2 and 3.2;
- expand the stories that remain to at least 350 words of original
  explanation with two or more independent sources;
- publish new approved stories steadily for a few weeks, aiming for roughly
  30–40 substantial ones.

---

## 6. Security findings

### 6.1 Approval security (tested directly against the backend)
These checks were scripted HTTP requests to `worker.fetch`. They used real
`@clerk/backend` token verification, RSA-signed JWTs and a stubbed JWKS
endpoint, with D1 emulated over SQLite. They did not go through the editor UI.
All 52 passed.

- **Rejected tokens:** a missing, malformed, expired, forged (wrong key) or
  wrong-`azp` token gives 401. A valid user who is not allowlisted gets 403. A
  disallowed `Origin` gets 403.
- **No self-approval at creation:** creating a story with status `published` or
  `approved`, or with an injected `approvedBy`, is refused. The server sets
  status and approval fields itself.
- **Editors cannot approve or publish.** An editor-role user cannot approve or
  publish any story, AI-assisted drafts included (403).
- **Publishing order and revisions:**
  - publishing before approval gives 409;
  - approving or publishing a stale revision gives 409;
  - editing an approved story withdraws its approval, and a later publish gives 409;
  - concurrent stale writes give 409.
- **Notes and approver-only actions:** request-changes and reject need a note.
  They and reopen are approver-only. A story with changes requested cannot be
  approved until it is resubmitted.
- **Image rights gate:** an unverified image blocks approval with 422, while
  still allowing submission.
- **Locked states:** published and rejected stories are locked against edits.
- **Export:** export works only for published records and carries the
  approver's ID. A duplicate ID gives 409.
- **Audit trail:** every action is logged with its actor.
- **Malformed input:** an iframe or HTML embed, a `javascript:` URL, a
  path-traversal-style ID, a junk status and DELETE requests are all rejected
  (400/404/405).
- **CORS:** a preflight echoes only allowed origins and sends no credentials
  header.
- **AI cannot approve:** there is no AI identity or service token. AI drafting
  runs inside an editor's session, and its output is saved only as a Draft.
- **Publishing the site still needs a human:**
  - `scripts/import-approved.js` accepts only exported records that carry an approval.
  - `validate-articles.js` fails any story dated after 2026-12-04 that has no approval record.
  - `CLAUDE.md` tells AI agents the same rule.

### 6.2 Configuration findings
- **Production allows localhost origins.** `wrangler.jsonc` `SITE_ORIGINS`
  includes `http://localhost:5500` and `http://127.0.0.1:5500`, and the same
  list is used as Clerk `authorizedParties`. The risk is low, because it still
  needs a valid session token for an allowlisted user. But a page on someone's
  local port 5500 could make authenticated calls if it obtained a token.
  **Resolution:** move these to `env.dev` (or `.dev.vars`) and keep only the
  live domain in production.
- **`ENQUIRY_TO_EMAIL` is committed** in `wrangler.jsonc`. It is already
  published on the contact page, so this is not a leak. Make it a secret if you
  prefer.
- **Rate limits:**
  - editorial routes have no rate limit, but they are authenticated and allowlisted;
  - reaction POSTs are limited to 20 per 60 seconds per voter;
  - reaction GETs are not limited, and each is a D1 read.

  Recommend a WAF rate rule on `/api/*`.
- **Secret scan:** no keys, tokens or secrets in tracked or untracked files.
  `.dev.vars` and `.wrangler/` are gitignored. The Clerk publishable key in the
  frontend is public by design.
- **Frontend:**
  - every page has a CSP;
  - YouTube is restricted to `youtube-nocookie`, with click-to-load and a strict ID check;
  - story text is HTML-escaped in the build;
  - JSON-LD escapes `<`.

---

## 7. Deployment risks

1. **Generated files must ship with the data.** `articles/`, `category/`,
   `sitemap.xml` and `data/article-ids.json` are untracked. If `data/articles.js`
   is committed without them, the sitemap points at pages that don't exist.
   Run `node validate-articles.js && node scripts/build-site.js` immediately
   before committing, and commit everything in one go.
2. **The Worker and the site depend on each other.** Reactions and the
   editorial desk call the Worker, and reactions fetch
   `data/article-ids.json` from the live site. Deploy the site first, then the
   Worker after section 4 is complete. Until then, reactions stay hidden and
   the editorial desk can't load stories. If the Worker is running without
   D1, the desk says the database is not configured. The public site is
   unaffected.
3. **Legacy URLs forward only with JavaScript.** Old
   `pages/article.html?id=` and `pages/category.html?category=` links forward
   to the new URLs in the browser. Crawlers that don't run JS see a page with
   an empty canonical and `noindex`. This is acceptable, but it is not a server
   redirect (see 3.1).
4. **The live URL structure changes.** The new canonical URLs are
   `/articles/<id>/`. Expect Search Console to show the old query URLs as
   excluded for a few weeks.
5. **The commit is large.** About 46 paths have changed, including many
   hand-edited pages. Review `git diff` before committing. Git may also warn
   about CRLF/LF line endings, because the repository uses CRLF. The warnings
   are harmless, but don't let an editor reformat every line.
6. **Hot-linked images.** If any remote host blocks hot-linking, the image
   falls back to a placeholder. It will not break, but it may look broken.
7. **Rollback.** This is a plain GitHub Pages branch deploy, so reverting the
   commit restores the previous site. D1 migrations only create new tables, so
   they need no rollback.
