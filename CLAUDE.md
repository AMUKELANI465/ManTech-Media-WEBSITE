# Mantech Media: rules for AI agents working in this repository

## Publishing requires explicit human approval. No exceptions.

- `data/articles.js` is the **live, published** archive. Anything added there
  goes public on the next deploy.
- Never add, rewrite, unpublish or delete a story in `data/articles.js`
  unless the human editor has explicitly approved that exact text in the
  conversation (for example: "approved, publish it"). "Looks good" about an
  earlier version is not approval of a later revision.
- AI-prepared stories go to `_editorial/drafts/<id>.json` with
  `"status": "awaiting_approval"` (or to the editorial desk). The editor
  reviews, requests changes, and approves. Only then may the story be added
  to the site, with an `editorial` approval record naming the approver.
- Never set `approvedBy` or `approvedAt` yourself. They record a human's
  decision.
- Do not commit, push, deploy, send newsletters or post to social media
  without explicit instruction.

## Editorial standards (see pages/editorial-policy.html)

- Research independently and prefer primary sources. Do not paraphrase a single
  publisher's article.
- Never invent facts, figures, quotations, sources, results, fixtures or
  transfers. If something cannot be verified, say so or leave it out.
- Label company claims, reports, rumours and analysis as such. A transfer is
  "confirmed" only after an official club or league announcement.
- Record every source in the draft. Note image rights honestly
  (`imageCredit.rights`; `unverified` blocks approval).
- Embed videos only from the publisher's official YouTube channel, only where
  embedding is enabled, and credit the publisher.

## Mandatory video (every new story, including football)

- Every story dated after 2026-12-04 needs at least one relevant, verified,
  attributed YouTube video from the original publisher (official channels and
  established broadcasters). Video research is part of article research.
- Record in the draft's `video` section: title, publisher/channel, video ID,
  URL, relevance, date checked, embedding status, attribution, the searches
  made and any concerns. Title and publisher must be YouTube's exact strings.
- Verify with YouTube oEmbed (200 = exists and embeddable). Never guess or
  invent a video ID, never use an unrelated video or an unofficial re-upload,
  never download/re-upload, bypass embedding restrictions or use any iframe
  other than the existing click-to-load youtube-nocookie embed. Never imply
  Mantech Media produced third-party footage.
- If no suitable video exists, mark the draft `Video Required`, log the
  searches and why nothing fit, and leave it in draft. Only the human editor
  can grant an exception (approver-only route, logged). AI agents must never
  grant, request on the editor's behalf, or simulate one, and must never set
  `verification` fields by hand: the Worker's video check records them.
- `node validate-articles.js` fails new stories with a missing, invalid or
  unverified video.

## Library publications (data/library.json)

- The same approval rule applies to publications. AI agents may create and
  edit drafts in `_editorial/library/` and run `check`, but must not run
  `node scripts/library.js publish`, `unpublish` or `feature` without the
  editor's explicit instruction, and must never supply `--approved-by`
  themselves or edit `approval` records.
- Never invent publication content, page counts, prices, previous prices,
  discounts, ratings, reviews or download figures. Never place a fake or
  placeholder PDF in `assets/library/`.
- Paid publications must not have their full PDF in this repository.
- See `_docs/07-library.md`.

## Workflow commands

```sh
node validate-articles.js          # must pass before any build
node scripts/build-site.js         # regenerates articles/, category/, sitemap.xml
node scripts/import-approved.js f  # adds an approved, published desk record
node scripts/library.js list       # Library drafts, publications, homepage feature
node --test tests/library.test.js  # Library tests
cd cloudflare-api && npm test      # Worker tests, including workflow rules
```

`articles/`, `category/`, `sitemap.xml` and `data/article-ids.json` are
generated: edit the data files, then rebuild.
