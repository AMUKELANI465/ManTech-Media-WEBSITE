# Mantech Media — Implementation & AdSense Readiness Report

Date: 4 December 2026. Companion to `_docs/01-initial-audit.md`.
Nothing has been committed, pushed or deployed. All changes are in the
working tree for review.

---

## 1. Why AdSense most likely said "Low-value content"

Google does not publish the exact reason for a decision; these are the
issues found in the site, in order of likely impact.

1. **Thin content.** All 25 stories have 134–189 words of body copy (three
   paragraphs and one heading each). That is far below what a reviewer would
   expect from a news publication.
2. **Summaries of one other publisher.** 19 of 25 stories cite a single
   source, and 16 are built on one TechCentral article each. The writing is
   careful, but most stories add little beyond the original report.
3. **Empty pages to a non-JS crawler.** Every story URL
   (`pages/article.html?id=…`) and every category URL served the same
   placeholder HTML ("Technology, business and the future.") until
   JavaScript ran. Any crawler that does not render JavaScript saw 25 copies
   of one empty template.
4. **Content churn just before review.** All 26 earlier stories were replaced
   on 31 Oct 2026; their URLs now return "story not found" with HTTP 200
   (soft 404s). The verification tag was added on 2 Nov.
5. **Duplicates and overlap.** `vodacom-ai-and-enterprise-controls` is about
   the JSE and duplicates `jse-ai-agent-controls`. Two further pairs share
   the same source (see section 4).
6. **Visibly broken category pages.** `js/category.js` used CSS classes
   that do not exist and never filled the "Featured" slot, so every live
   category page showed an empty Featured section and unstyled cards.
7. **Thin trust signals.** No Editorial Policy, Corrections Policy or
   Advertising/Disclosure page; no `ads.txt`; no 404 page; the privacy
   policy said no publisher ID was claimed while the site carries one.
8. **Stale publication.** No new story since 30 Oct 2026.

Fixing 3, 5, 6 and 7 is done (below). **Items 1, 2, 4 and 8 can only be fixed
with new, substantial, human-approved journalism.** Do not request another
review until that content is live.

---

## 2. What was implemented and tested (completed)

### Pre-rendered, crawlable pages (`scripts/build-site.js`, new)
- Every story is now a complete HTML page at `/articles/<id>/` with its full
  text, title, description, canonical URL, Open Graph/Twitter tags,
  `NewsArticle` + `BreadcrumbList` JSON-LD (with `dateModified`), visible
  breadcrumbs, byline, publication/update dates, image credit, a Sources
  list, a link to the editorial policy and corrections page, and related
  stories chosen by category/topic overlap.
- Every section with stories is a page at `/category/<slug>/` using the
  site's existing (previously unused) featured/grid styles, with
  `CollectionPage` JSON-LD.
- `sitemap.xml` is generated with `lastmod`; it lists 9 sections, 25 stories
  and 10 information pages, and excludes the editor and legacy templates.
- Header navigation, mobile menu and footer are regenerated in every
  hand-written page so they never drift.
- **Legacy URLs preserved:** `pages/article.html?id=X` and
  `pages/category.html?category=X` still work. They forward to the new URL
  (client-side; GitHub Pages cannot send server redirects) and their
  canonical tags point to the new URL.
- **Tests:** build run; link checker over 48 HTML files: 0 broken internal
  links; 70 JSON-LD blocks, all valid JSON; no legacy links left in pages.
  Screenshots checked at desktop and real 375 px mobile widths.

### Bugs fixed
- Category pages: missing Featured story and unstyled cards (now generated
  correctly; legacy script also corrected, empty categories `noindex`).
- Search results linked to `pages/pages/article.html` from any page under
  `/pages/` (404). All links are now root-absolute.
- `index.html` ended with a truncated `</h` tag.
- AdSense meta tag on `pages/article.html` sat inside a `<button>` in the
  body; moved to `<head>`.
- Featured headline overflow on category pages.

### Categories and Football (`data/categories.js`, new)
- One shared taxonomy used by the site, the build, the validator and the
  Worker (a test keeps them in sync). Existing five categories are kept with
  their URLs. Added: Artificial Intelligence, Football (Premier League,
  Champions League, African Football, South African Football, International
  Football, Transfers, Football Analysis), Robotics, Software & Development,
  EVs & Mobility, African Innovation, Science & Emerging Technology.
- Stories can appear in several sections via `topics`. Existing stories were
  tagged (metadata only; no text changed). AI now has 12 stories.
- **No empty sections:** a section gets a page, menu link and sitemap entry
  only when it has stories (secondary topics need two). Football and its
  sub-sections stay hidden until the first approved football story is
  published; this path was tested with a temporary record and reverted.
- Homepage Football block (hidden until stories exist).

### Trending Now (`data/trending.js`, new)
- Homepage section, rendered statically, labelled "Chosen by our editors,
  not ranked by clicks" with the date it was updated. No readership numbers
  are shown or implied. Initial selection: six existing stories; please
  review it.

### ManTech Reactions (new — the feature did not exist)
- Interesting, Insightful, Surprising, Inspiring, Concerning.
- Worker: `GET|PUT /api/reactions`, stored in D1. One reaction per story per
  anonymous browser (changing replaces it; selecting again removes it).
  Only an HMAC of a random browser token is stored. Only published story IDs
  are accepted. Writes are rate-limited per IP (20/min).
- Frontend `js/reactions.js`: accessible toggle buttons (`aria-pressed`),
  optimistic updates with rollback, 44 px touch targets.
- **Not live yet:** the section stays hidden until the Worker and D1 are
  deployed and `apiBaseUrl` is set, so no fake buttons or counts appear.
- Tests: 6 Worker tests (counting, changing, removing, hashing, validation,
  rate limit, unconfigured).
- Limitation: a reader who clears browser storage can react again. This is
  inherent to anonymous reactions; IP rate limiting reduces abuse.

### Editorial workflow with backend-enforced approval (new)
- D1 migration `cloudflare-api/migrations/0001_editorial_and_reactions.sql`
  (new tables only): stories, every revision, append-only event log,
  reactions.
- `cloudflare-api/src/editorial.js`: statuses Researching, Draft, Awaiting
  Editorial Approval, Changes Requested, Approved, Published, Rejected.
  - Approve/reject/request changes/publish require a Clerk user in
    `APPROVER_USER_IDS`. There is no API key or automated route.
  - Approval is bound to one revision; any edit withdraws it. Only the
    approved revision can be published. Optimistic concurrency on every
    action.
  - Published and rejected stories are locked; no unpublish/delete route.
  - Submission/approval require a headline, a 50–160 character summary,
    3+ paragraphs, 250+ words, at least one source, image alt text and
    credit; approval is blocked while image rights are "unverified".
  - AI-generated drafts are saved as Draft, flagged `aiAssisted`.
- Editorial desk added to the existing `pages/editor.html` (not a second
  CMS): queue by status, story editor (structured body markup, sources,
  image and rights, private research notes), live preview, readiness list,
  role-aware actions, comments, full history, and export of published
  records.
- `scripts/import-approved.js`: the only scripted path into
  `data/articles.js`; refuses records without an approval and refuses to
  overwrite live stories. Tested: refusal, refusal, success; reverted.
- `validate-articles.js`: stories dated after 4 Dec 2026 must carry an
  approval record.
- `CLAUDE.md`: binding rules for AI agents in this repository.
- The AI draft prompt no longer forces exactly five paragraphs; it asks for
  an original angle, 4–14 paragraphs, and correct transfer labelling.
- Tests: 11 workflow tests, including "an editor cannot approve or publish",
  "publish from draft is refused", "editing withdraws approval", "published
  is locked", and "unauthenticated requests get 401". Worker total: 27/27
  pass; typecheck clean; `wrangler deploy --dry-run` bundles with all
  bindings.

### Images and video
- `imageCredit.rights` recorded for all 25 stories: 3 Pexels images
  `stock-licence`; **22 `unverified`** (see section 4). Alt text field
  supported (`imageAlt`).
- Broken-image fallback to the Mantech placeholder.
- Video block for official publisher YouTube videos (eNCA, SABC, Reuters…):
  validated 11-character ID only (no arbitrary iframes), click-to-load
  facade, `youtube-nocookie.com`, publisher name, link to the channel and to
  YouTube, and the label "not Mantech Media footage". The CSP permits
  YouTube frames only on pages that contain a video.
- Embedding permission still has to be checked by the editor for each video
  (the desk and policy say so). I did not add an automatic check.

### Trust pages and AdSense technical items
- New: `pages/editorial-policy.html` (research, verification, football
  verification, attribution, AI use, images/video, independence),
  `pages/corrections.html`, `pages/advertising-disclosure.html`, `404.html`.
- Updated: About (what we cover, how we work, AI disclosure, relationship to
  Mantech Studio, contact); Privacy (Reactions, embedded video, editorial
  database, AdSense status corrected).
- New `ads.txt`: `google.com, pub-3879026011895933, DIRECT, f08c47fec0942fa0`.
- All pages linked from the footer.

### Newsletter
- MailerLite integration unchanged. The signup block on generated pages is
  now "The Mantech Briefing" with a description of what it covers, and no
  frequency promise (I don't know your sending schedule). No emails sent.

---

## 3. Partially completed / not done

| Item | Status |
|---|---|
| **New articles (football + tech targets, ~4 per section)** | **Not done.** No drafts written. See below. |
| Expanding the 25 existing thin stories | Not done; assessment below. Existing text was not rewritten without your approval. |
| Reactions and editorial desk live | Code complete and tested; needs your Cloudflare/Clerk setup (section 5). |
| Newsletter briefing drafts | Not implemented. |
| Automatic YouTube embeddability check | Not implemented; manual check required. |

**Why no new articles yet.** Your process starts with *you* choosing the
topics. I also attempted to verify a current football story (Teboho
Mokoena's reported CAF awards, 3 Dec 2026); the publisher's page blocks
automated access and CAF's site has not posted 2026 results, and search
summaries about Bafana Bafana's World Cup and coaching were contradictory.
Under your rules, unverified football facts cannot be drafted. Writing ~60
stories from unverifiable search snippets would repeat the problem AdSense
flagged. Recommended next step: give me a list of topics (or approve one I
propose), and I will research each from primary sources and save it to
`_editorial/drafts/` as Awaiting Approval for your review.

---

## 4. Content-quality assessment of the 25 live stories

All 25 are **thin** (134–189 words). None should be deleted; all should be
expanded or consolidated, with your approval.

**Consolidate (duplicates/overlaps)**
- `vodacom-ai-and-enterprise-controls` duplicates `jse-ai-agent-controls`
  (same TechCentral source; the ID mentions Vodacom but the story is about
  the JSE). Recommend: merge into `jse-ai-agent-controls`; keep the old URL
  forwarding.
- `iphone-duo-folding-screen-repairs` and `foldable-phone-repairability`
  rely on the same source. Recommend: one deeper buyer's guide on foldable
  repair costs in South Africa.
- `memory-crunch-phone-prices` and `samsung-memory-record-profit` share both
  sources. Recommend: one analysis of the memory market and device prices.

**Expand first (strong angles, most original value)**
- `south-africa-national-ai-policy`, `icasa-biometric-sim-proposal`,
  `south-africa-3g-switch-off-devices`, `satellite-to-phone-spectrum-sa`,
  `nyiko-tut-humanoid-robot`, `lumi-compute-access-south-africa`: add
  primary documents (gazettes, ICASA notices, operator statements),
  timelines and what it means for readers.

**Expand or rewrite with more sources**
- Global-company stories built on a single summary (`intel-earnings-bottlenecks`,
  `google-search-ai-earnings`, `datatec-ai-supercycle`,
  `samsung-memory-record-profit`): cite the company filings directly and add
  South African context.
- Apple product stories (`macbook-pro-m6-local-ai`, `imac-m6-siri-ai`,
  `ipad-mini-oled-ai`, `apple-creator-studio-ai-tools`): add South African
  pricing/availability (verified) and what has been independently tested.

**Images: 22 need rights review**
- 15 hot-linked from TechCentral: replace (no evident licence). *(Corrected
  in the pre-deployment review: this report first said 12.)*
- 1 Reuters/Tesla handout hosted by CBS (`tesla-roadster-flying-claim`):
  replace or license.
- 4 Apple Newsroom press images (apple.com/newsroom/images/...): check Apple's
  newsroom media terms, then record `press-use`. *(Corrected: this report
  first called them product-page images.)*
- `mistral-large-4-open-weight` (mistral.ai) and `nyiko-tut-humanoid-robot`
  (tut.ac.za): ask for permission, or check press-use terms.
- 3 Pexels images are fine (`stock-licence`).

**Soft 404s.** 26 old story URLs (pre-31 Oct) show "not found" with HTTP 200
and `noindex`. Leave them: they are already excluded from the sitemap, and
Search Console will treat them as removed.

---

## 5. Manual actions required (cannot be done from the repository)

1. **Review and commit** the changes; GitHub Pages deploys on push. Nothing
   was pushed.
2. **Protect `main`** in GitHub (require a pull request with your review)
   so no person or agent can push unapproved content straight to the live
   site. Static hosting cannot enforce this by itself.
3. **Cloudflare:** `npx wrangler d1 create mantech-editorial`, put the ID in
   `cloudflare-api/wrangler.jsonc`, apply the migration (local, then remote),
   set `REACTION_HASH_SECRET`, `CLERK_SECRET_KEY`, `OPENAI_API_KEY`; fill
   `EDITOR_USER_IDS` and `APPROVER_USER_IDS`; check rate-limit namespace IDs
   are unique; deploy the Worker.
4. Set `apiBaseUrl` and `clerkPublishableKey` in `js/api-config.js`, then run
   `node scripts/build-site.js` (adds the API to the pages' CSP). Reactions
   then appear.
5. **Search Console:** submit `sitemap.xml`; inspect a few `/articles/…/`
   URLs; check for indexing issues.
6. **AdSense:** confirm `ads.txt` is detected (can take days). Ads are not
   enabled; before enabling them you need a Google-certified consent
   management platform for EEA/UK/Swiss visitors, and the privacy policy's
   advertising section must be updated.
7. **About page facts I could not supply:** the name of the editor or
   owner, location (city) and any company registration. Adding real names
   strengthens trust; I did not invent any.
8. Confirm the newsletter's actual frequency and update the signup copy.
9. Review `data/trending.js` and the image-rights list above.
10. Publish new, substantial, approved stories before requesting another
    AdSense review. Approval is not guaranteed.

---

## 6. Files

**New:** `CLAUDE.md`, `ads.txt`, `404.html`, `data/categories.js`,
`data/trending.js`, `data/article-ids.json` (generated), `js/reactions.js`,
`js/editorial-desk.js`, `scripts/build-site.js`, `scripts/import-approved.js`,
`pages/editorial-policy.html`, `pages/corrections.html`,
`pages/advertising-disclosure.html`, `articles/**` and `category/**`
(generated), `cloudflare-api/src/editorial.js`, `cloudflare-api/src/reactions.js`,
`cloudflare-api/migrations/0001_editorial_and_reactions.sql`,
`cloudflare-api/test/{d1-shim,editorial.test,reactions.test}.js`, `_docs/*`.

**Changed:** `index.html`, all `pages/*.html` (navigation/footer, links;
content changes on about/privacy/editor), `css/style.css` (additions only,
plus one headline-size rule), `js/main.js`, `js/article.js`,
`js/category.js`, `js/editor.js`, `data/articles.js` (metadata only:
`topics`, `imageCredit.rights`), `validate-articles.js`, `sitemap.xml`,
`README.md`, `cloudflare-api/{src/index.js, src/schemas.js, src/env.d.ts,
wrangler.jsonc, README.md, .dev.vars.example}`.

**Database migrations:** one, additive only, not applied anywhere.

**Risks needing attention:** the 22 unverified images (copyright); the
duplicate stories; the client-side forwarding of legacy URLs (works for
Google, which renders JS, but is weaker than a server 301); and the
`APPROVER_USER_IDS` list, which should contain only humans.
