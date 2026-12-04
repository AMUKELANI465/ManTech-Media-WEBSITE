# 06: Editorial package, draft import and migration report

> **Update, 4 December 2026 (later):** at the editor's instruction in the conversation, all 28 stories were published in `data/articles.js`, and the three merges were applied. The three superseded stories (`iphone-duo-folding-screen-repairs`, `vodacom-ai-and-enterprise-controls` and `memory-crunch-phone-prices`) now forward to the merged stories through `data/redirects.js`. The publication records are in `_editorial/published/`. No `approvedBy`/`approvedAt` or video-verification stamp was created; run the desk video check when the Worker is deployed. Sections below describe the package before publication.

Prepared 4 December 2026 by the AI assistant for the editor. **Nothing in this package
has been approved, published, committed, pushed or deployed.** The drafting work did not
touch `data/articles.js`: the live site still carries its 25 stories.

One earlier change today (12:34) is uncommitted in `data/articles.js`: live stories whose
images had `rights: "unverified"` were switched to licensed Wikimedia Commons copies in
`assets/images/stories/`, with credits and licences. No story text changed. Review it
with `git diff data/articles.js` before you commit.

## 1. Where things stand

| Area | Status |
|---|---|
| Drafts | 28 in `_editorial/drafts/`, all `awaiting_approval`. None has `approvedBy`, `approvedAt` or verification fields. |
| Videos | 28 of 28 have one official publisher video. All passed a live YouTube oEmbed check (HTTP 200, embeddable, available in ZA) on 4 Dec 2026. |
| Images | 28 of 28 have local files with recorded rights: 24 Creative Commons, 3 public domain/CC0, 1 stock licence carried over from the live story. None is `unverified`. |
| Draft import tool | Built and tested locally: the desk's **Import drafts** panel plus `scripts/import-drafts.mjs`. |
| Local dry run | 28 would import, 0 blocked, 0 failed. |
| Production import | **Not run.** No production credentials were used, and production authentication and the database have **not** been tested. Every result below is local. |
| Migration of the 25 live stories | Mapped in §6. Nothing has been deleted, unpublished or redirected. |
| Website integration | Tested in a throwaway preview build only (§5). The real `articles/`, `category/` and `sitemap.xml` are untouched. |

## 2. Content by category

The brief's target was about 4 per category, with no filler. I did not pad any category
to reach that number; stories I could not verify were dropped (listed in §8).

| Category | Drafts | Target gap |
|---|---|---|
| Business & Startups (`business`) | 6 | met |
| South Africa (`south-africa`) | 3 | 1 short |
| Devices / Technology (`devices`) | 3 | 1 short |
| AI (`artificial-intelligence`) | 2 (+8 tagged AI) | 2 short as primary category |
| Apple | 1 (+1 merge tagged Apple) | 2 short |
| Robotics | 1 | 3 short (the live Nyiko story is tagged robotics) |
| Software & Development | 1 (+2 tagged) | 3 short |
| EV & Mobility | 1 | 3 short |
| African Innovation | 1 (+1 tagged) | 3 short |
| Science & Emerging Tech | 1 (+2 tagged) | 3 short |
| Football (all subcategories) | 8 | see §3 |

## 3. Football coverage

| Subcategory | Drafts | Notes |
|---|---|---|
| Premier League | 1 | Arsenal's lead down to four |
| Champions League | 1 | Matchday 5, Real Madrid perfect |
| African | 3 | CAF Awards (all 15 winners checked against CAF's official live blog), CAF Champions League, McCarthy leaving Kenya |
| South African | 1 | Carling Knockout final (+4 others tagged `south-african-football`) |
| International | 2 | Bafana v Kenya (AFCON 2027 qualifiers), Banyana v Ecuador (World Cup play-offs) |
| Transfers | 0 | No officially confirmed transfer within the news window. Rumours were not written up as fact. The page stays hidden. |
| Analysis | 0 | Not written. The page stays hidden. |

**Time-sensitive pieces.** Recheck these on the day of approval:

- **Banyana:** the Uzbekistan match is on Saturday 5 December, and the draft says it is still to come.
- **Premier League and Champions League:** tables and standings.
- **Carling Knockout:** final.

The Banyana draft's research notes flag one scorer detail that comes only from a search summary.

## 4. Drafts in detail

Word counts cover paragraphs, lists and quotes. Most stories are news length (300 to 500
words). The merges and the GitHub piece are standard length.

| ID | Category | Words | Sources | Video (publisher, ID) | Image rights | Type |
|---|---|---|---|---|---|---|
| bafana-bafana-afcon-2027-qualifiers-kenya | international-football | 346 | 3 | SuperSport (`2RysFLcEYWY`) | creative-commons | new |
| banyana-banyana-world-cup-playoffs-ecuador | international-football | 344 | 2 | FIFA (`XNBENygo258`) | creative-commons | new |
| benni-mccarthy-kenya-exit-fifa-claim | african-football | 357 | 3 | The Star Kenya (`U3y846ZkhDo`) | creative-commons | new |
| caf-awards-2026-mokoena-sundowns | african-football | 478 | 4 | SuperSport (`1UB7waiEFZA`) | creative-commons | new |
| caf-champions-league-pirates-group-c-sundowns-out | african-football | 354 | 3 | CAF TV (`Nid-M08gd0I`) | creative-commons | new |
| carling-knockout-final-soweto-derby-durban | south-african-football | 426 | 4 | SABC News (`k5mpuFJMDpw`) | creative-commons | new |
| champions-league-matchday-5-real-madrid-perfect | champions-league | 542 | 3 | UEFA (`uJUN2WCrxuU`) | creative-commons | new |
| chowdeck-21-million-series-b-quick-commerce | african-innovation | 449 | 2 | Chowdeck Logistics (`Pt_Y62wHq_Y`) | creative-commons | new |
| easyequities-cyberattack-what-we-know | south-africa | 491 | 4 | BusinessDayTV (`A5kQ8KWM8CY`) | creative-commons | new |
| el-nino-very-strong-south-africa-summer | science-emerging-tech | 359 | 2 | eNCA (`zntDryfm1FQ`) | creative-commons | new |
| financial-regulators-ai-discussion-paper | business | 385 | 2 | SAReserveBank (`cZ2f1rmMCxQ`) | creative-commons | new |
| foldable-phone-repairability | devices | 847 | 3 | CBS News (`qald7K5lkoU`) | creative-commons | merge |
| gemini-4-live-translate-launch | artificial-intelligence | 362 | 2 | Engadget (`moq-myNQKL4`) | creative-commons | new |
| github-octoverse-2026-agents-start-40-percent-pull-requests | software-development | 627 | 2 | GitHub (`xbCa0aa4tRM`) | public-domain | new |
| gta-vi-record-launch-what-take-two-confirmed | business | 352 | 3 | Rockstar Games (`rz1B4B2yBZY`) | creative-commons | new |
| humanoid-robots-leave-the-lab-china-lg | robotics | 503 | 2 | NBC News (`RjPcC9uIS6U`) | creative-commons | new |
| jse-ai-agent-controls | business | 729 | 1 | Reuters (`K64Uwn80CyE`) | creative-commons | merge |
| meta-smart-glasses-south-africa-privacy | devices | 403 | 2 | DW News (`P2jlRzBfzq8`) | creative-commons | new |
| nersa-rooftop-solar-register-rules | south-africa | 423 | 2 | SABC News (`_GX3QXuR5ow`) | creative-commons | new |
| nvidia-rtx-spark-desktops-on-sale | devices | 348 | 2 | NVIDIA (`_tsiWjmWEZ8`) | public-domain | new |
| openai-apple-countersuit-trade-secrets | apple | 377 | 3 | CNBC Television (`xmqTNKoRg_g`) | creative-commons | new |
| post-quantum-encryption-warning-tech-giants | artificial-intelligence | 565 | 4 | WION (`ktxDU1h1Qv8`) | creative-commons | new |
| premier-league-title-race-arsenal-lead-four | premier-league | 440 | 3 | Premier League (`_ySYnsbuXtE`) | creative-commons | new |
| samsung-memory-record-profit | business | 563 | 3 | CNBC International Live (`S-rbeGYxWag`) | stock-licence | merge |
| sarb-payments-vision-update-scorecard | business | 379 | 3 | SAReserveBank (`vxARlmfdxOw`) | public-domain | new |
| spar-r127-million-software-write-off | business | 332 | 2 | BusinessDayTV (`TN1rVXKpqL4`) | creative-commons | new |
| starlink-south-africa-icasa-notice | south-africa | 377 | 2 | Newzroom Afrika (`E6w-C0oKnpU`) | creative-commons | new |
| valternative-r737m-electric-fleet-funding | ev-mobility | 342 | 2 | Engineering News (`7X37vv6OgQs`) | creative-commons | new |

Each draft carries:

- **Video record:** title, publisher, channel, upload date, the searches made, rejected candidates and concerns.
- **Sources list.**
- **Research notes:** what is verified, what is attributed and what is the editor's call.

Video concerns the editor should read:

- **Chowdeck:** the only official video is the company's own promotional video about its earlier Series A, not about the Series B.
- **Humanoid robots:** NBC's clip is 27 seconds of Chinese state-TV footage. WION `ou7z6Dn-QgE` is a verified alternative.
- **GitHub:** the video is GitHub's Universe keynote recap, not the Octoverse data itself.

## 5. Website integration (preview build, local only)

The preview was a copy of the site in the session scratchpad. All 28 drafts were rendered as if published, and the three merges replaced their live entries. The result was 50 stories, 50 article pages and 17 category pages.

| Check | Result |
|---|---|
| Sitemap | 77 URLs, including all 28 new article URLs and the football landing and sub-pages. No `_editorial` or `_docs` paths. |
| Structured data | 28 of 28 article pages have valid Article JSON-LD. |
| Pre-rendered (no-JS) body | 28 of 28. With scripts disabled, the article and football pages render headline, body and links. |
| Video | Static HTML has the click-to-load figure with a YouTube link and no iframe. On click it loads `youtube-nocookie.com/embed/…` only. |
| Image credits | 28 of 28 credit links present. The Commons link with accented characters is percent-encoded and returns 200. |
| Internal links | 1,856 checked across the new pages and the football landing page; 0 broken. |
| Related articles | Present on 28 of 28. |
| Football | The landing page lists 8 stories. Subnav shows Premier League, Champions League, African, South African and International. Transfers and Analysis stay hidden (0 stories; build reports "hidden until they have enough published stories"). The homepage links Football. |
| Search | The homepage search for "Banyana" returned 5 matching links. |
| Mobile (390px) and desktop (1280px) | Home, Football, Premier League and an article: no horizontal overflow, no broken images. |
| Drafts exposure | No `.nojekyll`, so GitHub Pages (Jekyll) does not serve `_` folders. Live check: `https://www.mant3chmedia.co.za/_editorial/drafts/…` returned 404, and `/_docs/…` returned 404. |

The console showed one problem that already exists on the live site. It is not caused by this package: MailerLite's `universal.js` injects an inline script, which the site's Content Security Policy blocks. Check whether the newsletter form still works on the live site.

## 6. Migration map for the 25 live stories

Nothing has been removed. GitHub Pages cannot issue server redirects. A "redirect" below
means either keeping the old page, or (if you approve) a small static forwarding page at
the old URL with a canonical link to the new one. `scripts/build-site.js` does not
generate those yet; that would be a separate change for you to approve.

| Live story (URL `/articles/<id>/`) | Replacement draft | Recommendation | Reason |
|---|---|---|---|
| foldable-phone-repairability | foldable-phone-repairability (merge, same URL) | Replace text in place; add "updated" note | Rewritten with current iStore, Samsung and Huawei terms |
| iphone-duo-folding-screen-repairs | foldable-phone-repairability | Retire; forward to `/articles/foldable-phone-repairability/` | Merged into the story above |
| jse-ai-agent-controls | jse-ai-agent-controls (merge, same URL) | Replace text in place | Updated JSE position |
| vodacom-ai-and-enterprise-controls | jse-ai-agent-controls | Retire; forward to `/articles/jse-ai-agent-controls/` | The ID names Vodacom but the story is about the JSE; it duplicated the JSE piece |
| samsung-memory-record-profit | samsung-memory-record-profit (merge, same URL) | Replace text in place | Combines the earnings and consumer angles |
| memory-crunch-phone-prices | samsung-memory-record-profit | Retire; forward to `/articles/samsung-memory-record-profit/` | Same sources as the Samsung story |
| starlink-ads-surveillance | (related) starlink-south-africa-icasa-notice | Keep; cross-link | Different story |
| icasa-biometric-sim-proposal | (related) starlink-south-africa-icasa-notice | Keep | Different story |
| satellite-to-phone-spectrum-sa | (related) starlink-south-africa-icasa-notice | Keep | Different story |
| nyiko-tut-humanoid-robot | (related) humanoid-robots-leave-the-lab-china-lg | Keep; cross-link | Still accurate; SA robotics angle |
| ai-software-clones-business-model | (related) github-octoverse-2026-… | Keep | Different story |
| google-search-ai-earnings | (related) gemini-4-live-translate-launch | Keep | Different story |
| south-africa-national-ai-policy | (related) financial-regulators-ai-discussion-paper | Keep | Different story |
| binance-6-billion-security-lesson | (related) easyequities-cyberattack-what-we-know | Keep | Different story |
| tesla-roadster-flying-claim | (related) valternative-r737m-electric-fleet-funding | Keep | Different story |
| mistral-large-4-open-weight | none | Keep | Still accurate background |
| macbook-pro-m6-local-ai | none (Apple: openai-apple-countersuit-…) | Keep | Product story, still current |
| apple-creator-studio-ai-tools | none | Keep | Still current |
| imac-m6-siri-ai | none | Keep | Still current |
| ipad-mini-oled-ai | none | Keep | Still current |
| south-africa-3g-switch-off-devices | none | Keep | Still relevant |
| datatec-ai-supercycle | none | Keep | Results story |
| intel-earnings-bottlenecks | none | Keep | Results story |
| lumi-compute-access-south-africa | none | Keep | Still relevant |
| polymarket-sa-mayor-markets | none | Keep | Still relevant |

**Important for the three merges.** `scripts/import-approved.js` deliberately refuses an
ID that is already on the site, so it cannot apply these merges. After you approve a
merge in the desk, the swap in `data/articles.js` and the retirement of the old story
must be done as an explicit edit that you approve in the conversation. This follows
the `CLAUDE.md` rule for rewriting or unpublishing.

## 7. Import tool and test results (all local)

- `node scripts/import-drafts.mjs`: dry run of 28 drafts gives 28 would import, 0 blocked, 0 failed. It checks the shared rules, the Worker's own `createArticleSchema` and the desk readiness rules (except the video check, which only the desk can run).
- `node scripts/import-drafts.mjs --bundle drafts-bundle.json`: bundle of 28 ready, 0 blocked.
- **Desk import in headless Chrome:** real site files and the real Worker code, run with an in-memory database and a locally signed test session.
  - The plan showed 28 to import. Running it sent 28 POSTs and created 28 stories, all `draft`, revision 1, video "not checked", and none approved.
  - A second run showed 28 already in the desk, the button was disabled and nothing was created.
  - No console errors.
- `cd cloudflare-api && npm test`: 43 of 43 pass. The 7 import tests cover:
  - incomplete drafts are blocked, and duplicates in a batch are refused;
  - the import is idempotent;
  - an import can't be submitted or approved without the video check;
  - authentication failures (no token, expired, wrong party, not allowlisted) stop the run with nothing created;
  - forged `approvedBy`, `verification` or `status: published` fields are rejected;
  - all real drafts pass the server rules.
- `node validate-articles.js`: passes (live data unchanged).
- Live check of all 28 drafts (`check-drafts`): schema OK, video verified, readiness clean after the video check.

## 8. Dropped or not written, and why

- **Not written up:** a school data breach, Icasa zero-rating, the bitcoin "quantum" sell-off and an SABC "Bafana coach" piece. I could not verify them to standard, or could not find an official video. The Bafana coach piece turned out to be from 2021.
- **Transfers:** none written, because no transfer was officially confirmed in the window.
- **Analysis pieces:** none written.
- **Category targets:** the gaps in §2 remain open.

## 9. External dependencies (yours to do; none were done)

1. **Database migration:** `cd cloudflare-api && npx wrangler d1 migrations apply mantech-editorial --remote` (applies `0002`). Run `--local` first if you want to check.
2. **Worker deploy:** `npx wrangler deploy` from `cloudflare-api/`, after `npm test` passes.
3. **Worker secrets and variables:**
   - `CLERK_SECRET_KEY`: `npx wrangler secret put CLERK_SECRET_KEY`.
   - `EDITOR_USER_IDS` and `APPROVER_USER_IDS`: your Clerk user IDs.
   - `SITE_ORIGINS`: `https://www.mant3chmedia.co.za`, plus any preview origin.
   - Turnstile secret if the subscribe and contact forms use it. See `cloudflare-api/.dev.vars.example` and `cloudflare-api/README.md`.
4. **Site config:** `js/api-config.js` needs the Worker URL, the Clerk publishable key and the Turnstile site key.
5. **Clerk:** add the production domain to allowed origins, and confirm the approver account.

## 10. Handover: step by step

1. Read this report and `_docs/05-video-requirement-report.md`.
2. Complete §9, then open `https://www.mant3chmedia.co.za/pages/editor.html` and sign in.
3. On your machine, run `node scripts/import-drafts.mjs --bundle drafts-bundle.json`.
4. In the desk, click **Import drafts**, choose the bundle, review the plan and click **Import**. Every story arrives as an unapproved Draft. Running it again is safe.
5. For each story:
   - read it, edit it or request changes;
   - run **Check video** (the desk records the verification; nobody sets it by hand);
   - recheck the time-sensitive facts in §3;
   - submit, approve and publish only if you're satisfied.
6. Export each published story. Run `node scripts/import-approved.js <file>`, then `node validate-articles.js` and `node scripts/build-site.js`. Review the diff before committing.
7. For the three merges and the three retirements, tell me which you approve and I will make that exact edit for your review.
