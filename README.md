# Mantech Media — website

The public site is plain HTML, CSS and vanilla JS on GitHub Pages. Published
stories live in `data/articles.js`; `scripts/build-site.js` pre-renders every
story and category as a complete, crawlable HTML page. A separate Cloudflare
Worker (`cloudflare-api/`) runs the editorial workflow (Cloudflare D1),
ManTech Reactions, AI-assisted drafting and advertising enquiries.

## Editorial workflow (human approval is mandatory)

```
Researching → Draft → Awaiting Editorial Approval → Approved → Published
                 ↑            │
                 └─ Changes Requested        (or Rejected)
```

1. An editor (or AI-assisted drafting) creates a story in the editorial desk,
   `pages/editor.html`. AI drafts are saved as **Draft**, never further.
2. The editor researches, edits, records sources and image rights, and
   submits it for approval.
3. An approver (`APPROVER_USER_IDS`) reads it and requests changes, rejects
   it, or approves **that exact revision**. Any later edit withdraws approval.
4. The approver publishes it, then copies the exported record (or runs
   `node scripts/import-approved.js record.json`) to add it to the site.
5. Rebuild, review the diff, commit and deploy.

These rules are enforced by the Worker, not by the buttons (see
`cloudflare-api/src/editorial.js` and its tests). There is no API key or
automated route that can approve or publish. `node validate-articles.js`
refuses new stories in `data/articles.js` without an approval record.
AI agents working in this repo must follow `CLAUDE.md`.

## Publishing a story by hand

1. Add the approved story to the top of `data/articles.js` (copy an existing
   record). New stories need an `editorial` approval record.
2. Optional fields: `topics` (extra category slugs from `data/categories.js`),
   `updated`, `imageAlt`, `imageCredit.rights`, `corrections`, `author`.
3. Content blocks: `paragraph`, `heading`, `subheading`, `quote`
   (`text`, `attribution`, `url`), `list` (`items`), `note`, `source`
   (`text`, `url`) and `video` (`provider: "youtube"`, `id`, `title`,
   `publisher`, `url`, `channelUrl`, `relevance`, `attribution`,
   `verification`) for official publisher videos only.
   Stories dated after 2026-12-04 must include at least one video verified
   by the editorial desk's video check (`verification.status: "verified"`,
   `embeddable: true`), or carry an editor-approved
   `editorial.videoException`. The desk export adds these fields; do not
   write them by hand. Videos render as a click-to-load placeholder: nothing
   loads from YouTube until the reader presses play.
4. Run:

   ```sh
   node validate-articles.js
   node scripts/build-site.js
   ```

`articles/`, `category/`, `sitemap.xml` and `data/article-ids.json` are
generated: never edit them by hand. Categories and topics with no (or too
few) published stories get no page and no menu link. Football appears in the
navigation automatically once its first approved story is published.

Trending Now (`data/trending.js`) is an editorial selection, labelled as
such: it is not a popularity ranking.

## Page map

```
index.html                           Homepage (Trending Now, Football when published)
articles/<id>/                       One pre-rendered story (generated)
category/<slug>/                     One pre-rendered section (generated)
pages/article.html?id=X              Legacy story URL → forwards to /articles/X/
pages/category.html?category=X       Legacy section URL → forwards to /category/X/
pages/about.html                     About Mantech Media
pages/editorial-policy.html          How we research, verify, use AI, correct
pages/corrections.html               Corrections policy
pages/advertising-disclosure.html    Advertising, sponsorship, Studio disclosure
pages/privacy.html                   Privacy policy
pages/contact.html, advertise.html, studio.html, work.html
pages/editor.html                    Private, noindex editorial desk
library/                             Library storefront (generated)
library/<slug>/, library/<slug>/read/ One publication and its online reader (generated)
404.html                             Not-found page (GitHub Pages serves it)
ads.txt                              AdSense authorised seller declaration
_docs/                               Audit and reports (not published: Jekyll skips _ folders)
_editorial/drafts/                   AI-prepared drafts awaiting review (not published)
_editorial/library/                  Draft Library publications and their files (not published)
```

## The Mantech Media Library

`/library/` is the site's digital bookstore of guides, reports and other
publications. Drafts live privately in `_editorial/library/<slug>/`;
published records are in `data/library.json` and their files in
`assets/library/<slug>/`. Everything is managed with
`node scripts/library.js` (new, attach, check, publish, unpublish, feature)
and pre-rendered by `scripts/build-site.js`. Publishing needs the
approving editor (`--approved-by`). Until the first publication is
published, the Library is not linked anywhere and its page is `noindex`.
Full instructions: `_docs/07-library.md`.

## How Subscribe works
Every page with a newsletter section (homepage, articles, categories, Library)
carries MailerLite's embedded form: `<div class="ml-embedded" data-form="UE3dbl">`
(account `2709829`). `js/main.js` loads MailerLite's `universal.js` only on
pages with that element, and MailerLite renders the form, handles signup,
double opt-in and the success message. No API key is stored in this repository.
The page Content-Security-Policy (`index.html`, `pages/article.html`,
`pages/category.html` and `contentSecurityPolicy()` in
`scripts/build-site.js`) allows MailerLite's script, style, font, connect and
frame origins; keep them in step. Form fields, double opt-in, the confirmation
email and its sender are configured in MailerLite. Review the MailerLite privacy
policy linked from `pages/privacy.html`.

## Security & SEO

- Pages declare a Content-Security-Policy using a meta element. Article
  imagery may load from HTTPS providers. GitHub Pages does not let this
  repository configure response security headers; those require a hosting
  or proxy-level configuration.
- The homepage Earth photograph is public-domain NASA imagery, “Africa and
  Europe from a Million Miles Away,” captured by DSCOVR/EPIC. See the
  [NASA image description](https://www.nasa.gov/image-feature/africa-and-europe-from-a-million-miles-away).
- Data inserted into page templates is HTML-escaped. External article/source
  URLs are restricted to HTTPS; see `escapeHTML()`, `safeContentURL()` and
  `safeExternalURL()` in `js/main.js`.
- `robots.txt` and `sitemap.xml` are at the project root. Canonical and
  article metadata use the `www.mant3chmedia.co.za` hostname configured by
  `CNAME`.
- Article and category content is rendered by JavaScript. Google can render
  these pages after script execution; static social crawlers may only see the
  shared HTML template. True per-article server rendering requires a hosting
  change or a static URL/build strategy.
- Favicons ship in both light and dark variants (`prefers-color-scheme`)
  so the logo stays visible in a dark browser tab bar.

## Code layout

```
data/articles.js          All published stories. data/categories.js holds
                           the taxonomy; data/trending.js the editors' picks.
css/style.css              All styling, one file.
js/main.js                 Runs on every page: date, menu, search, Subscribe.
js/category.js               Runs only on pages/category.html.
js/article.js                Legacy ?id= story URLs (forwards to /articles/<id>/).
js/advertise.js               Sends verified advertising enquiries to the API.
js/api-config.js              Public API URL and browser-side provider keys.
js/editor.js                  Clerk sign-in and AI-assisted draft generation.
js/editorial-desk.js          Editorial desk: story queue, editing, review actions.
js/reactions.js               ManTech Reactions (hidden unless the API is configured).
js/library.js                 Library search/filters, sample viewer, online reader.
data/library.json             Published Library catalogue and homepage feature setting.
scripts/library.js            Library management CLI (see _docs/07-library.md).
scripts/library-core.js       Library rules and validation (shared).
scripts/build-site.js         Pre-renders stories, sections and the sitemap.
scripts/import-approved.js    Adds an approved, published desk record to the site.
cloudflare-api/              Separately deployed Cloudflare Worker API.
assets/icons/                 Logo marks + favicons (light + dark), generated
                               from the source logo.
assets/images/                 og-image.jpg (social share) + 5 shared category
                                placeholders (fallback option — see the
                                template comment in data/articles.js).
assets/images/articles/         One unique placeholder image per story,
                                 named to match its "id".
```

The frontend is static; backend secrets belong only in Cloudflare Worker
secrets and must never be added to `js/api-config.js`.
