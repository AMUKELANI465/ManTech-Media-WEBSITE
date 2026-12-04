# Mantech Media: final pre-deployment remediation report

Date: 2026-12-04. Follows `_docs/03-pre-deployment-review.md`.

This work changed no published article text. It made no change to DNS,
hosting, Cloudflare, Clerk, AdSense or MailerLite. Nothing was committed,
pushed or deployed. The three merged articles are drafts awaiting your
approval.

---

## Deployment-readiness recommendation

**The site is technically ready to deploy. I recommend deploying it.**

Every test and check in section 5 passes. Images are now self-hosted, credited
and licensed. The production configuration contains no local origins and no
secrets. The old URLs behave as agreed.

**Two caveats remain:**

1. **The content is still thin.** Each story has 134–229 words of body copy.
   Until the merged drafts are approved and the remaining stories expanded,
   an AdSense "low-value content" refusal remains likely. Deployment does not
   depend on this, but an AdSense application does. AdSense approval is not
   guaranteed in any case.
2. **The editorial desk and reactions will not work yet.** They need the
   external setup in section 6. Until then they stay hidden or report "not
   configured", and the public site is unaffected.

---

## 1. Images replaced and remaining rights issues

### What was checked

**Sources and licences.** Each of the 22 images was traced to its original
source and checked for an established licence:
- **TechCentral (15):** hot-linked editorial images, with no licence offered.
  Two are **Reuters agency photographs**: the Intel CEO photo by Anna
  Wang/Reuters, and the Google image.
- **CBS (1):** a Tesla handout distributed by Reuters and hosted by CBS.
- **Apple Newsroom (4):** Apple's newsroom pages state "All rights reserved"
  and give no reuse licence. Apple's trademark and image guidelines say
  written permission is needed to use photographs Apple owns or licenses. The
  images therefore did **not** have established rights.
- **Mistral AI's website (1) and TUT's website (1):** no licence was found.

**Outcome.** No permission or licence could be established for any of the 22.
Attribution alone was not treated as permission. **All 22 were replaced.**

**Replacement source.** Every replacement comes from **Wikimedia Commons**,
where each file page records the author and licence. For each file, the
licence, author, credit line and description were read from the Commons API.
Every image was then viewed, so the alt text describes what the photo actually
shows.

**Rejected candidates:**
- **A Vosveteit.sk foldable photo:** it added conditions beyond its CC
  licence.
- **A TUT campus photo:** its provenance pointed to a third-party website.
- **Logos and AI-generated images:** rejected outright.

### How the images are now served
- **Self-hosted:** the images are stored under `/assets/images/stories/<id>.jpg`,
  at most 1,200 px and 50–330 KB each. They are no longer hot-linked, so they
  cannot vanish or be swapped by a third party.
- **Data fields:** each story now has `imageAlt` and an `imageCredit` with
  `text`, `url` (the Commons file page), `rights`, `licence` and `licenceUrl`.
- **Captions:** each caption reads, for example, "Image: Johannesburg Stock
  Exchange building, Andres de Wet via Wikimedia Commons, CC BY-SA 3.0". Both
  the credit and the licence are links. This was added to `scripts/build-site.js`
  and to the legacy `js/article.js`.
- **No pixel edits:** the images were only scaled down. Some are cropped for
  display by CSS (`object-fit`); the files themselves are unaltered.
- **Earlier models labelled:** three Apple stories now show *earlier* models,
  because no freely licensed photo of the new M6 or OLED models exists. These
  are the M3 MacBook Pro, the M4 iMac and the 7th-generation iPad mini. The
  credit and alt text say so, to avoid misleading readers.
- **Nyiko story:** this now shows a TUT campus building, not the robot itself.
  No licensed photo of Nyiko was available. The alt text and credit say what
  is shown.

### Image register (old → new)

| Story | Old image | New image (Commons file) | Licence |
|---|---|---|---|
| tesla-roadster-flying-claim | Tesla handout via Reuters, hosted by CBS News | Tesla Roadster prototype at its 2017 launch, Smnt ([Tesla roadster 2020 prototype (cropped).jpg](https://commons.wikimedia.org/wiki/File:Tesla_roadster_2020_prototype_(cropped).jpg)) | CC BY-SA 4.0 |
| mistral-large-4-open-weight | Mistral Large 4, Mistral AI | Mistral AI chief executive Arthur Mensch, Slush ([Arthur Mensch.jpg](https://commons.wikimedia.org/wiki/File:Arthur_Mensch.jpg)) | CC BY 4.0 |
| binance-6-billion-security-lesson | Bitcoin illustration, TechCentral | A Bitcoin token and a laptop, Shixart1985 ([Close-up of a Bitcoin physical coin in a womans hand and a laptop on her lap.jpg](https://commons.wikimedia.org/wiki/File:Close-up_of_a_Bitcoin_physical_coin_in_a_womans_hand_and_a_laptop_on_her_lap.jpg)) | CC BY 2.0 |
| starlink-ads-surveillance | Starlink terminal, TechCentral | Starlink flat-panel dish on a truck, Tony Webster ([Starlink Flat Panel Dish on Roof of Truck (53371298608).jpg](https://commons.wikimedia.org/wiki/File:Starlink_Flat_Panel_Dish_on_Roof_of_Truck_(53371298608).jpg)) | CC BY 2.0 |
| iphone-duo-folding-screen-repairs | Samsung Galaxy Z Fold8, TechCentral | iPhone Duo, SimonWaldherr ([IPhone Duo 12.jpg](https://commons.wikimedia.org/wiki/File:IPhone_Duo_12.jpg)) | CC BY 4.0 |
| macbook-pro-m6-local-ai | 14-inch MacBook Pro with M6, Apple Newsroom | 14-inch MacBook Pro (earlier M3 model) in a shop, Kyu3a ([M3 Macbook Pro 14 inch Space Grey model.jpg](https://commons.wikimedia.org/wiki/File:M3_Macbook_Pro_14_inch_Space_Grey_model.jpg)) | CC BY-SA 4.0 |
| apple-creator-studio-ai-tools | Apple Creator Studio, Apple Newsroom | Video editing in Final Cut Pro (2007), Joi Ito ([Hiroyuki Nakano doing the Final Cut Pro thing.jpg](https://commons.wikimedia.org/wiki/File:Hiroyuki_Nakano_doing_the_Final_Cut_Pro_thing.jpg)) | CC BY 2.0 |
| imac-m6-siri-ai | iMac with M6, Apple Newsroom | iMac (earlier M4 model) in a store, Seasider53 ([IMac M4 2024.jpg](https://commons.wikimedia.org/wiki/File:IMac_M4_2024.jpg)) | CC BY 4.0 |
| ipad-mini-oled-ai | iPad mini, Apple Newsroom | iPad mini (7th generation, earlier model), メイド理世 ([IPad Mini 7 (November 1, 2024).jpg](https://commons.wikimedia.org/wiki/File:IPad_Mini_7_(November_1,_2024).jpg)) | CC BY-SA 4.0 |
| foldable-phone-repairability | Samsung Galaxy Z Fold8, TechCentral | Samsung Galaxy Z Fold 7 in a store, Ivebeenhacked ([Samsung Galaxy Z Fold 7 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Z_Fold_7_(cropped).jpg)) | CC BY-SA 4.0 |
| south-africa-3g-switch-off-devices | Cellular network tower, TechCentral | Mobile network mast in Johannesburg, TapticInfo ([5G Cell Tower in Johannesburg.jpg](https://commons.wikimedia.org/wiki/File:5G_Cell_Tower_in_Johannesburg.jpg)) | CC BY-SA 4.0 |
| satellite-to-phone-spectrum-sa | Vodacom CTO Dejan Kastelic, TechCentral | Artist's impression of a satellite constellation (IAU), IAU / Daniëlle Futselaar ([Large satellite constellation above the LOFAR telescope (ann23025a).jpg](https://commons.wikimedia.org/wiki/File:Large_satellite_constellation_above_the_LOFAR_telescope_(ann23025a).jpg)) | CC BY 4.0 |
| nyiko-tut-humanoid-robot | Nyiko, Tshwane University of Technology | Ruth First Hall, TUT Soshanguve South campus, Slippery slope302 ([Ruth First Hall (Soshanguve South Campus TUT).jpg](https://commons.wikimedia.org/wiki/File:Ruth_First_Hall_(Soshanguve_South_Campus_TUT).jpg)) | CC0 1.0 |
| datatec-ai-supercycle | Data-centre infrastructure, TechCentral (illustrative) | Server rack at the NERSC data centre, Derrick Coetzee ([Rear of rack at NERSC data center - closeup.jpg](https://commons.wikimedia.org/wiki/File:Rear_of_rack_at_NERSC_data_center_-_closeup.jpg)) | CC0 1.0 |
| intel-earnings-bottlenecks | Intel CEO Lip-Bu Tan, Anna Wang/Reuters via TechCentral | Intel headquarters, Santa Clara (2023), Coolcaesar ([Intel Headquarters in 2023.jpg](https://commons.wikimedia.org/wiki/File:Intel_Headquarters_in_2023.jpg)) | CC BY-SA 4.0 |
| google-search-ai-earnings | Google, Reuters via TechCentral | Google sign, Charleston Road, Mountain View, Dietmar Rabich ([Mountain View (CA, USA), Charleston Road, Google-Schild -- 2022 -- 2896.jpg](https://commons.wikimedia.org/wiki/File:Mountain_View_(CA,_USA),_Charleston_Road,_Google-Schild_--_2022_--_2896.jpg)) | CC BY-SA 4.0 |
| jse-ai-agent-controls | Johannesburg Stock Exchange, TechCentral (illustrative) | Johannesburg Stock Exchange building, Andres de Wet ([Johannesburg Stock Exchange.jpg](https://commons.wikimedia.org/wiki/File:Johannesburg_Stock_Exchange.jpg)) | CC BY-SA 3.0 |
| south-africa-national-ai-policy | Wits University's Benjamin Rosman, TechCentral | Union Buildings, Pretoria, Ruby D-Brown ([Union Buildings Pretoria 03.jpg](https://commons.wikimedia.org/wiki/File:Union_Buildings_Pretoria_03.jpg)) | CC BY 4.0 |
| lumi-compute-access-south-africa | Data-centre infrastructure, TechCentral (illustrative) | LUMI supercomputer at CSC's data centre, Finland, Alessandro Rampazzo, © European Union ([Visit of Henna Virkkunen, Executive Vice-president of the EC, to Finland (P-069409-00-19).jpg](https://commons.wikimedia.org/wiki/File:Visit_of_Henna_Virkkunen,_Executive_Vice-president_of_the_EC,_to_Finland_(P-069409-00-19).jpg)) | CC BY 4.0 |
| icasa-biometric-sim-proposal | SIM card, TechCentral | SIM card formats, Bidouille82 ([Formats de cartes SIM.jpg](https://commons.wikimedia.org/wiki/File:Formats_de_cartes_SIM.jpg)) | CC BY-SA 3.0 |
| polymarket-sa-mayor-markets | Polymarket mayoral markets, TechCentral | Voting station sign, Cape Town, 2026 local elections, Husskeyy ([Voting Station Signage in Cape Town, for the 2026 Local Government Elections.jpg](https://commons.wikimedia.org/wiki/File:Voting_Station_Signage_in_Cape_Town,_for_the_2026_Local_Government_Elections.jpg)) | CC BY-SA 4.0 |
| vodacom-ai-and-enterprise-controls | Johannesburg Stock Exchange, TechCentral (illustrative) | Johannesburg skyline (2017), Mark Hillary ([Johannesburg skyline 2017.jpg](https://commons.wikimedia.org/wiki/File:Johannesburg_skyline_2017.jpg)) | CC BY 2.0 |

**Not part of the 22, now checked:**
- **3 Pexels images:** these are unchanged and served under the Pexels
  licence. Each now has descriptive alt text.
- **Unreferenced files removed:** 31 image files were no longer used by any
  page but were still publicly served. They were removed from the working
  tree and remain recoverable from git history:
  - the 25 images in `assets/images/articles/` (old story IDs);
  - `apple.jpg`, `business.jpg`, `devices.jpg`, `news.jpg` and
    `south-africa.jpg`;
  - `hero_back_to_school_startframe__…png`.

  Most were Apple, Samsung or stock marketing images with no rights. Removing
  them breaks nothing on the site (link check: 0 broken). Any external links
  to those files will return 404.
- **Homepage static cards:** 8 cards still hot-linked the old images. They
  now use the new images and alt text.

### Remaining rights issues (low risk; your action)
- **Commons licences are the uploader's declaration.** These are the best
  available public record, but not a guarantee.
  - Two files carry an extra note of provenance. `Arthur Mensch.jpg` is a
    frame from Slush's YouTube video, released as CC BY. The LOFAR
    satellite image was produced by the IAU.
  - Recommendation: keep the credit links as they are. If a rights holder
    objects, replace the image promptly.
- **Two memory-chip stories share one Pexels image.** Pexels blocks
  automated requests, so the photo page could not be fetched. Its credit
  links to pexels.com rather than to the photo's own page. Recommendation:
  open the photo on Pexels and paste its page URL into `imageCredit.url`.
- **`earth-africa-nasa.jpg` (homepage hero)** is presumably NASA imagery and
  probably public domain, but its exact source is not recorded. Recommendation:
  find the NASA page, record it, and credit it on the About page.
- **Validator guard added.** `validate-articles.js` now fails a build when:
  - a Creative Commons image lacks a named and linked licence;
  - a `/assets/` image file is missing.

  It warns when alt text is missing or repeats the headline. There are 0
  image warnings, where there were 22 before.

---

## 2. Production configuration changes

| File | Change |
|---|---|
| `cloudflare-api/wrangler.jsonc` | `SITE_ORIGINS` is now only `https://www.mant3chmedia.co.za`. The localhost origins were removed, and a comment explains where local origins go |
| `cloudflare-api/.dev.vars.example` | Adds `SITE_ORIGINS` with the localhost origins for `wrangler dev`. `.dev.vars` is gitignored and never deployed |
| `cloudflare-api/README.md` | Step 6 now says production lists only the live origin |

**Verified:**
- **Dry run:** `wrangler deploy --dry-run` shows
  `env.SITE_ORIGINS ("https://www.mant3chmedia.co.za")`. Nothing was
  deployed.
- **Secret scan:** the built Worker bundle, `js/`, `pages/`, `index.html` and
  `wrangler.jsonc` contain no secret keys.
- **Frontend config:** `js/api-config.js` contains empty, browser-safe
  placeholders only.

**Domain choice:** the apex `https://mant3chmedia.co.za` was **not** added. I
did not invent domains. If the apex ever serves the site rather than
redirecting to `www`, add it to `SITE_ORIGINS` and to Clerk.

**Still needed from you** (unchanged from report 03, §4):
- **D1:** create the database, set its ID in `wrangler.jsonc`, then apply the
  migration.
- **Worker secrets:** `CLERK_SECRET_KEY`, `RESEND_API_KEY`,
  `TURNSTILE_SECRET_KEY` and `REACTION_HASH_SECRET`, plus `OPENAI_API_KEY` if
  you use AI drafting.
- **User IDs:** set `EDITOR_USER_IDS` and `APPROVER_USER_IDS` to real Clerk
  user IDs.
- **`js/api-config.js`:** set the Worker URL and the Clerk publishable and
  Turnstile site keys.
- **Clerk:** set the production instance's allowed origin to
  `https://www.mant3chmedia.co.za`.
- **Optional:** a Cloudflare WAF rate rule on `/api/*`.

---

## 3. URL handling decisions

As recommended in report 03, with no Cloudflare or hosting change:

- **One forward, the only genuine replacement.** In `js/article.js`, the old
  URL `pages/article.html?id=ai-changing-software-development`, which carried
  the Mistral Large 4 report until 31 October, now forwards to
  `/articles/mistral-large-4-open-weight/`. Nothing else is in the map, and
  `hasOwnProperty` guards it, so IDs such as `constructor` and `__proto__`
  don't match.
- **The other 25 retired IDs** still show the "We couldn't find that story"
  page with `noindex,follow`. None of them is restored, and none is redirected
  to the homepage or to an unrelated story.
- **Tested:** all 26 old IDs, plus current IDs and the prototype-name edge
  cases, were run through `js/article.js` in a stubbed browser. Results: 1
  forward, 25 noindex not-found pages, and current IDs forward to their own
  pages.
- **Limitation:** forwarding is client-side, and these URLs return HTTP 200,
  not 301 or 410. GitHub Pages can't do better without a hosting change, so
  this was left as is.
- **If you approve the merges in section 4,** the two retired IDs
  (`vodacom-ai-and-enterprise-controls` and
  `iphone-duo-folding-screen-repairs`), plus `memory-crunch-phone-prices`,
  would be added to the same map. They would forward to their merged stories.
  This is **not** done yet.

---

## 4. Three proposed merged articles (drafts awaiting your approval)

The drafts are saved in `_editorial/drafts/`. That folder is not published:
Jekyll excludes underscore folders, and the build does not read it. Each file
has `"status": "awaiting_approval"` and no `approvedBy` or `approvedAt`. Each
contains:
- the proposal (which ID is kept, which is retired, and what happens on approval);
- the overlap analysis;
- the unique information kept;
- the repetition removed;
- the source list;
- the unsupported or unverified claims;
- the complete article in the editorial desk's schema.

All three pass the Worker's `createArticleSchema` and its approval-readiness
check, with 0 problems. Every quotation and figure was checked against the
full text of its source, fetched on 4 December 2026.

**No published story was changed or deleted.** Approving a merge means
approving that exact text. After that, the kept story is replaced at its
existing URL, and the other is retired with a forward.

### 4.1 JSE (`_editorial/drafts/jse-ai-agent-controls.json`)
- **Merges:** `jse-ai-agent-controls`, which is kept, and
  `vodacom-ai-and-enterprise-controls`, which is retired. Its ID names
  Vodacom, but the story is about the JSE.
- **Title:** "The JSE Is Testing AI Agents, but Only as Advisers for Now". 701
  words.
- **Source:** Alicia Greenwood's TechCentral column (30 Oct 2026), labelled as
  an opinion column by the JSE's COO.
- **Added from the source:**
  - the JSE's three current uses of AI;
  - the equity-trade-data trial;
  - her full quote on autonomy and accountability;
  - the forum examples and the 58-fold cost example.
- **Unverified (labelled in the text):** the McKinsey and BCG figures she
  cites were not checked against the underlying reports. The forum results
  are claims by unnamed companies. There is no JSE primary source for the
  trial.

### 4.2 Foldable repairs (`_editorial/drafts/foldable-phone-repairability.json`)
- **Merges:** `foldable-phone-repairability`, which is kept, and
  `iphone-duo-folding-screen-repairs`, which is retired.
- **Title:** "Foldable Phone Repairs in South Africa: What iStore, Samsung and
  Huawei Cover". 771 words.
- **Sources:**
  - TechCentral (28 Oct, with its 30 Oct correction);
  - 9to5Mac (Apple's statement);
  - the **Consumer Protection Act, section 56**, checked against the Act's
    text on gov.za. Section 56(2) gives a six-month right to repair,
    replacement or refund; section 56(3) requires a replacement or refund if
    a repair fails within three months.
- **Added:**
  - the brands' plan prices and claim fees;
  - Huawei's uncovered inner-screen repair price of about R15,000;
  - what iStore's iCarePlus covers;
  - 9to5Mac's note that AppleCare+ is not needed;
  - a buyer's checklist.
- **Unverified (labelled in the text):**
  - Apple's US$999 US repair price is attributed to TechCentral, because
    Apple's page loads its prices dynamically.
  - The ~R24,000 South African figure is TechCentral's estimate.
  - Plan prices date from 28 October and may have changed.
  - Wendy Knowler's reading of the Act is attributed to her.
  - The legal summary is marked "not legal advice".

### 4.3 Memory chips (`_editorial/drafts/samsung-memory-record-profit.json`)
- **Merges:** `samsung-memory-record-profit`, which is kept, and
  `memory-crunch-phone-prices`, which is retired. Its consumer angle is kept.
- **Title:** "Samsung's Record Quarter Shows Who Gains, and Who Pays, in the AI
  Memory Boom". 563 words.
- **Sources:**
  - Samsung's **actual Q3 results of 29 October**, a primary source neither
    original story used;
  - Samsung's 8 October guidance;
  - Reuters via TechCentral.
- **Added:**
  - Device Solutions operating profit of KRW 106.5 trillion, about 99% of
    the group total. This is labelled as Mantech Media's calculation.
  - The MX and Networks operating loss of KRW 0.6 trillion, "due to cost
    pressures".
  - TrendForce's price outlook, Samsung's capex plans and the risks.
- **Corrected:** both originals implied that phone prices would rise. No
  source says so, and the draft states this explicitly.

---

## 5. Tests and build results (all run on 4 December 2026, after the changes)

| Check | Result |
|---|---|
| `node validate-articles.js` | Pass: 25 articles, 0 errors. 29 warnings, all thin-content or overlapping-source; 0 image warnings (22 before) |
| `node scripts/build-site.js` | Pass: 25 article pages, 9 category pages |
| Worker tests (`npm test`) | **28/28 pass** |
| Type check (`npx tsc --noEmit`) | Clean |
| Worker dry-run build | Pass; production vars confirmed |
| Generated article pages (25) | 0 issues: title, description, canonical, `og:url`, NewsArticle (headline, dates, image, citations), BreadcrumbList, sources, single h1, no noindex, **alt text describes the image** |
| Sitemap | 44 URLs, no duplicates; every URL exists, is self-canonical and indexable |
| AdSense meta | In `<head>` on all 48 public HTML files, never in `<body>` |
| Structured data | 70 JSON-LD blocks, all valid |
| Internal links and assets | 3,076 local `href`/`src` references in 48 files: **0 broken**. All 22 new image files exist; `og:image` is absolute |
| Licence links | Present in the caption on all 22 Commons-image pages |
| Old image hosts | No reference anywhere to the old TechCentral, CBS, Apple Newsroom, TUT or Mistral image URLs |
| Without JavaScript | Scripts stripped and pages rendered in headless Chrome. The homepage shows images, Trending and the Latest list; article pages show the full text, image and credit; mobile at 500 px is fine |
| With JavaScript | Homepage renders. Local `/assets` images are allowed by `safeContentURL` on the HTTPS origin; tested directly |
| Same build state | Rebuilding gives byte-identical output (hash unchanged). `data/article-ids.json` and `articles/` match the 25 IDs in `data/articles.js`; 0 pages with a stale image or alt |
| Legacy forwards | 26/26 old IDs behave as described in section 3 |

**Remaining failures:** none.

**Test caveats:**
- A local HTTP server was not permitted, so pages were rendered from
  `file://` copies. In that setup, JS-generated root paths cannot load
  images; this is an artefact of the harness, as confirmed by testing
  `safeContentURL` under both origins.
- Real D1, Clerk, Resend, Turnstile and OpenAI remain untested until they are
  configured.

---

## 6. Remaining manual requirements

**Before you deploy:**
1. Review the diff (about 80 changed paths) and commit everything together,
   including `articles/`, `category/`, `sitemap.xml`, `data/article-ids.json`,
   `assets/images/stories/` and the removed images.
2. Optionally, fix the Pexels credit URL and record the source of the NASA
   hero image (section 1).

**Editorial (needs your decision):**

3. Review the three drafts in `_editorial/drafts/`. To approve one, say
   "approved, publish it" for that exact text, or request changes.
4. Expand the remaining stories, which are all under 350 words, before
   applying to AdSense.

**External setup** (needed for the editorial desk and reactions, not for the
public site):

5. Complete the steps in section 2: D1, secrets, the user ID lists,
   `api-config.js` and the Clerk origin.

**After deployment:**

6. Check that `ads.txt` is reachable and that the AdSense site verification
   passes.
7. Submit `sitemap.xml` in Search Console.
8. Expect the old `?id=` URLs to drop out of the index over the following
   weeks.

---

## Files changed in this remediation

- **Data:** `data/articles.js`. Only the image, `imageAlt` and `imageCredit`
  fields changed; no story text.
- **Images:** added `assets/images/stories/` (22 images); removed the 31
  unreferenced images listed in section 1.
- **Pages:** `index.html` (static card images and alt text) and the
  regenerated `articles/`, `category/` and `sitemap.xml`.
- **Build:** `scripts/build-site.js` (licence link in captions).
- **Scripts:**
  - `js/article.js`: the retired-ID forward, the licence link and `imageAlt`.
  - `js/main.js` and `js/category.js`: card alt text uses `imageAlt`.
- **Validator:** `validate-articles.js` (licence, image-file and alt-text checks).
- **Worker config:** `cloudflare-api/wrangler.jsonc`,
  `cloudflare-api/.dev.vars.example` and `cloudflare-api/README.md`.
- **Drafts:** `_editorial/drafts/` (3 drafts).
- **Docs:** this report.
