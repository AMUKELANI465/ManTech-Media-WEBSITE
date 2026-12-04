# Mantech Media — Initial Audit (Phase 1)

Audit date: 4 December 2026. Scope: every tracked file in the repository, the
live site at `https://www.mant3chmedia.co.za`, and the git history.

## Architecture as it actually exists

| Layer | What is there |
|---|---|
| Hosting | GitHub Pages (custom domain via `CNAME`), Jekyll processing on (no `.nojekyll`). |
| Content store | `data/articles.js` — a global `articles` array (25 records). There is no database and no CMS. Note: `js/article.js` is the article *renderer*, not the store. |
| Rendering | 100% client-side. `pages/article.html?id=X` and `pages/category.html?category=X` ship placeholder HTML; `js/article.js` / `js/category.js` fill it in. The homepage ships hard-coded fallback HTML that `js/main.js` then replaces. |
| Backend | `cloudflare-api/` Cloudflare Worker: `POST /api/drafts` (Clerk-authenticated, OpenAI-generated draft, **not stored**), `POST /api/advertise` (Turnstile + Resend), `GET /health`. `js/api-config.js` has an empty `apiBaseUrl`, so the Worker is not connected to the live site. |
| Newsletter | MailerLite embedded form (account `2709829`, form `UE3dbl`), lazy-loaded, success flag stored in `localStorage`. |
| Editorial tool | `pages/editor.html` (noindex), Clerk sign-in, generates a draft JSON to copy by hand. |
| AdSense | `google-adsense-account` meta tag on all pages (on `pages/article.html` it is misplaced inside `<body>`, inside a `<button>`). No ad code. **No `ads.txt` (live URL returns 404).** |

## 1. What currently works

- HTTPS, apex → `www` 301 redirect, `robots.txt` and `sitemap.xml` (200).
- Clean, consistent visual identity: off-white `#f7f7f5`, near-black `#111`, Georgia serif headlines, Arial body, generous editorial spacing, monochrome cards.
- Mobile menu, search overlay, category listing, article rendering, related stories.
- Good security hygiene: `escapeHTML`, `safeContentURL`, `safeExternalURL`, per-page CSP, Worker input validation with zod, Clerk allowlist, Turnstile, rate limits. Worker tests 10/10 pass, typecheck clean.
- Every article has at least one HTTPS source link and an image credit; all 25 images currently load.
- Article validator (`validate-articles.js`) checks metadata, duplicates and sources.

## 2. What is incomplete

- **CMS / editorial workflow**: drafts are not saved; there are no statuses, no review history, no approval step, no roles. Publishing = hand-editing `data/articles.js`.
- **ManTech Reactions**: does not exist in the codebase.
- **Trending Now**: does not exist.
- **Football**: no category, no content.
- **Video embeds**: no support.
- **Trust pages**: no Editorial Policy, Corrections Policy or Advertising/Disclosure Policy page (short sections exist inside About/Privacy).
- **`ads.txt`**: missing.
- **404 page**: none; unknown article IDs return HTTP 200 "story not found" (soft 404).

## 3. What needs improvement

### Content (the main AdSense risk)
| Measure | Finding |
|---|---|
| Articles | 25, all dated 6–30 Oct 2026; nothing published in the 5 weeks since. |
| Length | **134–189 words of body copy each** (3 paragraphs + 1 heading). |
| Sources | 19 of 25 cite a single source; 16 of 25 are built on a single TechCentral article. |
| Structure | Every article follows an identical 3-paragraph template. |
| Duplicates | `vodacom-ai-and-enterprise-controls` is about the JSE, not Vodacom, and covers the same TechCentral piece as `jse-ai-agent-controls`. |
| History | All 26 earlier articles were replaced on 31 Oct 2026; their URLs now serve soft-404s. |

The writing itself is careful (it separates claims from facts), but each piece is
essentially a short summary of one other publisher's report. That is the
textbook profile of "low-value content".

### Technical SEO
- Article and category pages are identical placeholder HTML until JavaScript runs; social crawlers (and any crawler that does not render JS) see 25 copies of "Technology, business and the future."
- Article URLs are query-string URLs on a single template.
- Sitemap has no `lastmod`; it is maintained by hand.
- No breadcrumbs or BreadcrumbList data; `NewsArticle` JSON-LD lacks `dateModified` and is injected by JS.
- Image `alt` = headline for every image.

### Images
12 hero images are hot-linked from TechCentral, 1 from CBS News (a Tesla/Reuters handout photo), 4 from apple.com product pages, 1 from mistral.ai, 1 from tut.ac.za, 3 from Pexels. Only the Pexels images have a clear reuse licence. Hot-linking also makes the site depend on third-party servers.

## 4. What should remain unchanged
- The visual identity, layout system and `css/style.css` class vocabulary.
- The security helpers and CSP approach.
- MailerLite integration (no API key in the frontend).
- The Worker's existing routes, validation and tests.
- All existing article IDs and URLs (they must keep resolving).
- Studio / Work / Advertise pages.

## 5. Technical risks
- No build step today: any pre-rendering must stay dependency-free and simple.
- GitHub Pages cannot do server-side redirects; URL changes need canonical tags plus client redirects.
- Adding persistence (reactions, editorial workflow) requires a database the project does not yet have; Cloudflare D1 fits the existing Worker. Creating it needs the owner's Cloudflare account.
- Image reuse rights are unverified for most hero images.
- Without branch protection, anyone (including an AI agent) with push access can edit `data/articles.js` directly; static hosting cannot enforce approval by itself.

## 6. What is required to meet the brief
1. Substantially deeper, original, multi-source articles, reviewed and approved by a human (most important).
2. Server-rendered (pre-rendered) article and category pages with correct metadata.
3. Trust pages, `ads.txt`, a proper 404 page and an accurate privacy policy.
4. An editorial workflow with backend-enforced approval (Worker + D1).
5. Reactions (Worker + D1), Trending Now, Football and the new topic taxonomy, and safe video embeds.
