# Mantech Media — website

The public frontend is plain HTML, CSS and vanilla JS hosted on GitHub Pages.
Article records live in `data/articles.js`; a separate Cloudflare Worker API
handles editorial draft generation and advertising enquiries. There is no
database, CMS, or frontend build step.

## How to post a new story

1. Research the story and collect reliable source URLs and notes.
2. Optionally use the private editorial workspace at `pages/editor.html` to
   create an unpublished draft from those sources. Verify every claim against
   the original sources; the tool does not save or publish drafts.
3. Open **`data/articles.js`** and copy an existing article object in the
   `articles` array.
4. Replace its ID, title, description, category, date, and content with the
   reviewed story. Add source blocks at the end of `content`, and provide an
   image plus its credit before publishing.
5. Save and run `node validate-articles.js`.

That's it. No build step. The story appears automatically on the
homepage, its category page, search, and its own article page. The site
currently ships with 25 sourced stories across News, Apple, Devices,
Business and South Africa.

To change a story image, edit its `image` value in `data/articles.js`.
Use a local `/assets/...` path or a direct HTTPS image URL. Add an
`imageCredit` with the creator/provider and a link to the image's source or
license page; the article displays that credit beneath the image. You do not
need to download or delete a remotely hosted image when swapping its URL.
For factual reporting, add one or more `source` blocks at the end of the
article's `content` array.
Displayed read time is recalculated from article copy when the data loads.

Run `node validate-articles.js` before publishing. The check verifies
required article metadata, unique IDs/headlines, categories and HTTPS source
references, and flags articles below the five-paragraph editorial target.
It does not independently fact-check claims or generate articles.

## Page map

```
index.html                        Homepage
pages/category.html?category=X    News / Apple / Devices / Business / South Africa
pages/article.html?id=X           One story (X = the "id" field in data/articles.js)
pages/about.html                  About Mantech Media
pages/studio.html                 Mantech Studio — the company/services side (not news)
pages/work.html                   Studio project showcase
pages/contact.html                Contact (CTO: mabasaamu0@gmail.com)
pages/advertise.html              Advertising and partnership enquiries
pages/privacy.html                Privacy policy + editorial accuracy note
pages/editor.html                 Private, noindex AI-assisted draft workspace
```

The separate API in `cloudflare-api/` provides authorised, source-grounded
article drafts and server-delivered advertising enquiries. Drafts are returned
to the editor for review and are never saved or published automatically. The
advertising form remains unavailable until its Cloudflare, Turnstile, Clerk
and Resend settings are configured; the direct email address remains as a
fallback. See [cloudflare-api/README.md](./cloudflare-api/README.md) for
setup, secrets and deployment steps.

The header nav includes a "Studio" link (subtle outlined pill) alongside
the news categories, and the homepage's Business section includes one
quiet, honestly-labeled Mantech Studio card among the story cards —
that's the site's one native promo slot, in `js/main.js`.

## How Subscribe works
The homepage, category pages, and article pages use the MailerLite embedded
form with public form ID `UE3dbl` and account ID `2709829`. The hosted form
handles signup and confirmation; no MailerLite API key is stored in this
static repository. After a successful form submission, the browser stores a
boolean flag to hide the form on that browser; the email address is not saved
locally. A "Show signup form" control clears the flag. In MailerLite, confirm
the destination group, double opt-in, consent fields and campaign-tracking
settings. The loader is added only where a form is present. Review the
MailerLite privacy policy linked from `pages/privacy.html`.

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
data/articles.js          All story content lives here — the only file
                           you should need to touch to publish something.
css/style.css              All styling, one file.
js/main.js                 Runs on every page: date, menu, search, Subscribe.
js/category.js               Runs only on pages/category.html.
js/article.js                Runs only on pages/article.html.
js/advertise.js               Sends verified advertising enquiries to the API.
js/api-config.js              Public API URL and browser-side provider keys.
js/editor.js                  Clerk-protected editorial draft workspace.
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
