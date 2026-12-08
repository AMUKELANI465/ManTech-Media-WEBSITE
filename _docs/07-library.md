# The Mantech Media Library: how to publish and manage publications

The Library is the site's digital bookstore: a storefront at `/library/`, one
page per publication at `/library/<slug>/` (for example
`https://www.mant3chmedia.co.za/library/from-idea-to-inbox/`) and an online
reader at `/library/<slug>/read/`. Like the rest of the site it is static:
`scripts/build-site.js` pre-renders every page from `data/library.json`.

## Where things live

| What | Where | Public? |
| --- | --- | --- |
| Draft publications and their files | `_editorial/library/<slug>/` | No (folders starting with `_` are not published) |
| Published catalogue | `data/library.json` | Yes |
| Files of published publications | `assets/library/<slug>/` | Yes |
| Generated pages | `library/` | Yes (never edit by hand) |
| Management CLI | `scripts/library.js` | — |
| Rules and validation | `scripts/library-core.js` | — |

Until the first publication is published, `/library/` is a "first
publication is on its way" page marked `noindex`, it is not in the
navigation, the sitemap or the homepage, and nothing else on the site
changes.

## Publishing the first guide (step by step)

```sh
# 1. Create the draft
node scripts/library.js new from-idea-to-inbox --title "From Idea to Inbox" --subtitle "..." --category guides --price 0

# 2. Attach the files (each is checked by its content, not its name)
node scripts/library.js attach from-idea-to-inbox --pdf "C:/path/to/guide.pdf"
node scripts/library.js attach from-idea-to-inbox --cover "C:/path/to/cover.jpg" --alt "Describe the cover"
node scripts/library.js attach from-idea-to-inbox --social "C:/path/to/social-1200x627.jpg"
node scripts/library.js attach from-idea-to-inbox --sample "C:/path/to/page-3.jpg" --alt "..." --caption "Chapter 1 opening"
#    (repeat --sample for each sample page; clear-samples removes them)

# 3. Write the text in _editorial/library/from-idea-to-inbox/publication.json:
#    summary, description (paragraphs), learn, tableOfContents, audience, keywords

# 4. Check it, then preview it privately
node scripts/library.js check from-idea-to-inbox
node scripts/build-preview.js --serve        # http://127.0.0.1:5700/library/

# 5. After the editor approves this exact version:
node scripts/library.js publish from-idea-to-inbox --approved-by "Editor name" --feature

# 6. Validate, build, review the diff, then commit and deploy
node validate-articles.js && node scripts/build-site.js
```

`check` reports anything missing. `publish` refuses to run without
`--approved-by`, re-runs every check, moves the files from
`_editorial/library/<slug>/` to `assets/library/<slug>/` and adds the record
(with its approval record) to `data/library.json`.

### The record (`publication.json`)

| Field | Notes |
| --- | --- |
| `title`, `subtitle` | Shown everywhere; used in the page title and link previews |
| `author`, `publisher` | Default "Mantech Media" |
| `category` | One of the slugs in `data/library.json` → `categories` |
| `summary` | 1–2 sentences, at most 220 characters: cards, homepage, search and link-preview description |
| `description` | List of paragraphs for "About this publication" |
| `learn` | List: "What you will learn" |
| `tableOfContents` | List of `{ "title": "...", "page": 5, "items": ["optional sub-topics"] }` |
| `audience` | Optional "Who it is for" line |
| `price` | `{ "amount": 0, "currency": "ZAR" }`; 0 = free. Only the actual price: "was" prices and discounts are rejected |
| `purchaseUrl` | Paid only, optional: an https link to an external checkout |
| `orderEmail` | Paid only, optional: the address "Buy" opens a prefilled order email to (used when there is no `purchaseUrl`). The editor replies with payment details and emails the full PDF, which stays outside this repository |
| `launchOffer` | Paid only, optional: `{ "days": 7, "priceAfter": 160 }`, plus `"endsOn": "YYYY-MM-DD"` (the real last day) once sales start. Pages never show dates: they say "50% off for the first week of launch. R160.00 after that." While `onSaleSoon` is true, `endsOn` may be left out and the offer waits; once the book is on sale `endsOn` is required (first sale day + days − 1), and `price.amount` is charged until then, `priceAfter` after (rebuild the day after `endsOn`). Never a "was" price: only use it when the price really will rise |
| `checkout` | Paid only, optional: `"paystack"` turns "Buy" into the Paystack checkout (needs `orderEmail` as the fallback). It only takes effect once `js/api-config.js` names the shop API; until then the button stays an email order. See `cloudflare-api/README.md`, "Library shop" |
| `file` | Filled by `attach --pdf` (name, size, page count). If the page count can't be read, run `set-pages <slug> <n>` |
| `cover` | Filled by `attach --cover`; `alt` is required. Without a cover, a typeset Mantech cover is shown |
| `socialImage` | Optional 1200×627 image for LinkedIn and other link previews (otherwise the cover is used, cropped) |
| `sample` | `pages` (images, each with `alt` and optional `caption`) and optional `pdf` (a sample PDF) |
| `edition`, `language`, `isbn`, `keywords` | Optional details |

File limits: PDFs under 95 MB (GitHub refuses files over 100 MB; over 40 MB
gives a warning), images JPEG/PNG/WebP under 5 MB. Password-protected PDFs
are refused because browsers cannot open them for readers.

## Choosing the homepage publication

```sh
node scripts/library.js feature from-idea-to-inbox   # feature this one
node scripts/library.js feature --none               # no explicit choice
node scripts/library.js feature --fallback newest    # with no choice: show the newest (default)
node scripts/library.js feature --fallback hide      # with no choice: hide the section
node scripts/build-site.js                           # always rebuild afterwards
```

The homepage section ("Knowledge should be accessible.") appears between
Watch and Trending Now. Its heading and text are in `data/library.json` →
`homepage.heading` / `homepage.text`. Unpublishing the featured publication
clears the choice automatically.

## Updating or unpublishing

```sh
node scripts/library.js unpublish from-idea-to-inbox
```

This moves the files back to `_editorial/library/<slug>/` and removes the
pages on the next build. To publish a new edition: unpublish, `attach` the new
PDF, edit the text, `check`, then `publish` again with the approving editor
(the original publication date is kept and an "Updated" date is added).

## Free and paid publications

- **Free (R0.00):** labelled "Free digital edition". Visitors can download the
  PDF directly or read it online, with no account, email or checkout.
- **Paid:** the configured price is shown. Payment processing is not built,
  so the full PDF of a paid publication is refused by the validator (the site
  is public: anyone could download it). Offer a sample PDF and/or sample
  pages. Without a `purchaseUrl` the page says plainly that online purchasing
  is not yet available. When checkout and protected delivery are built, the
  full file must be delivered from protected storage, not from this repository.

## How visitors read and download

- **Download PDF:** a direct link to `/assets/library/<slug>/<slug>.pdf` with a
  friendly file name (`<slug>-mantech-media.pdf`).
- **Read online:** `/library/<slug>/read/` checks the file exists, shows a
  loading state, then displays the PDF in the browser's own PDF viewer. On
  phones and tablets, where browsers cannot show a PDF inside a page, it offers
  "Open the PDF" (the device's viewer) and "Download" instead. If the file is
  missing or the connection fails, it shows an error with Try again and a
  direct link.
- **Sample pages:** open in an enlarged viewer (keyboard arrows work); without
  JavaScript they open as images.

## Checks and tests

```sh
node scripts/library.js validate     # the published catalogue
node validate-articles.js            # articles + Library (run before any build)
node --test tests/library.test.js    # Library tests (copies the site to a temp folder)
node scripts/build-preview.js --library-demo --serve
#   adds three generated, clearly labelled placeholder publications to the
#   private preview, to check the layout before real publications exist
```

The build refuses to run if the catalogue is invalid: a missing or
mismatched PDF, a missing approval record, files in `assets/library/` that
belong to no published publication, or a paid publication with its full PDF.
