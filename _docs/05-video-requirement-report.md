# 05 — Mandatory video requirement: implementation and verification report

Prepared 4 December 2026. Nothing was committed, pushed, deployed or published.

## What the rule is now

Every story dated after **2026-12-04**, football included, must carry at least
one relevant YouTube video from the original publisher. That video must be
verified, attributed and embeddable. Otherwise an approver must have granted a
logged exception. The rule is enforced in four places:

| Layer | Enforcement |
|---|---|
| Editorial Worker (`cloudflare-api`) | `submit`, `approve` and `publish` re-run the video check live against YouTube oEmbed and are refused (422) unless every video verifies. With no video the story stays in draft ("Video Required"). |
| Exceptions | `POST /api/editorial/articles/:id/video-exception`: approvers only (403 for editors), note required, revision-checked, logged as `video_exception_granted` / `video_exception_revoked`. |
| Validator (`validate-articles.js`) | Fails new stories with a **missing** video ("Video Required"), an **invalid** video (bad ID, no title or publisher, URL for a different ID) or an **unverified** one (no `verification.status: "verified"`, embedding not confirmed, no attribution or source URL). Prints a per-run video summary. |
| Editorial desk (`pages/editor.html`, `js/editorial-desk.js`) | A Video panel on each story shows the title, publisher, URL, relevance, attribution, verification result, YouTube channel and title, embedding status and problems. It has a click-to-load preview, a "Check videos with YouTube" button and approver-only exception controls. The story list shows a "Video Required" or "Not verified" badge. |

Verification can be recorded only by the Worker. The block schema has no
`verification` field, so a client or AI agent that sends one is refused (400).
The AI drafting route cannot propose videos.

### How a video is verified

YouTube's oEmbed endpoint (`https://www.youtube.com/oembed`):

- **200:** the video exists and embedding is allowed. The response gives the channel name and title.
- **401/403:** embedding is disabled or the video is private. The video is blocked.
- **400/404:** the video was not found. The video is blocked.
- **Anything else, or a timeout:** the check fails closed.

The channel name must match the block's `publisher`, and the YouTube title must
match the block's `title` (case and punctuation are ignored). The check is tied
to the story revision, so any edit means re-checking.

### Presentation on the site

- A local click-to-load placeholder shows the publisher and title. Nothing is requested from YouTube or Google, not even a thumbnail, until the reader presses play.
- On play, the `youtube-nocookie.com` embed loads, built only from a validated 11-character ID.
- Without JavaScript, the control is a normal link to the video on YouTube.
- Fixed 16:9 frame, so there is no layout shift. Accessible label: "Play video: *title*, from *publisher* (loads YouTube)".
- The caption carries the attribution ("Not Mantech Media footage"), the channel link, a privacy note and a fallback link if the publisher removed the video.

## Files changed

- `cloudflare-api/migrations/0002_video_requirement.sql` (new): adds the `video_check_json` and `video_exception_json` columns.
- `cloudflare-api/src/editorial.js`: video fields, `verifyVideos`, `videoProblems`, `videoLabel`, `checkArticleVideos`, `setVideoException`, readiness and export changes.
- `cloudflare-api/src/index.js`: oEmbed lookup and the two new routes.
- `cloudflare-api/test/editorial.test.js`: video tests.
- `scripts/build-site.js`: placeholder markup, attribution and fallback.
- `js/main.js`: click-to-load handler.
- `css/style.css`: video and desk-panel styles.
- `validate-articles.js`: video checks and summary.
- `js/editorial-desk.js` and `pages/editor.html`: the Video panel. The CSP `frame-src` now allows `www.youtube-nocookie.com` for the preview.
- `CLAUDE.md`, `README.md`, `cloudflare-api/README.md`: the rule, the routes and the migration.
- `_editorial/drafts/*.json`: video blocks and a `video` research record in each draft.

**Action for you before deploying the Worker:** apply migration 0002 with
`npx wrangler d1 migrations apply mantech-editorial --remote`. The Worker
makes outbound requests to `www.youtube.com/oembed`.

## Verification run (4 December 2026)

| Check | Result |
|---|---|
| `npm test` (Worker) | 36/36 pass |
| `tsc --noEmit` | clean |
| Endpoint security QA (stubbed Clerk JWKS and oEmbed) | 62/62. Covers: Video Required → 422; editor exception → 403; exception without note → 400; approver exception → submit 200; client-sent `verification` → 400; embedding disabled → recorded and submit 422; non-allowlisted video check → 403; export carries verification |
| Validator rule cases (synthetic stories) | 10/10 as expected: verified, missing, unverified, not embeddable, bad ID, URL mismatch, no attribution, valid exception, exception without note, pre-rule story |
| Desk shorthand parse/serialise round trip | stable, including the older 4-part form |
| `node validate-articles.js` (live data) | passes. 25 stories predate the rule; 0 under it |
| Build, page, SEO and link QA | pass. No `ytimg` requests on any article page |
| Drafts: schema + **live** Worker `verifyVideos` against real YouTube | 3/3 verified; readiness clean after the check |

The 25 published stories are dated before the rule, so they are not
required to carry a video. Adding videos to them would change published text,
so that needs your approval story by story.

## Batch report: drafts awaiting approval

| | |
|---|---|
| Articles drafted | 3 |
| With a verified video | 3 |
| Awaiting video verification | 0 (the desk re-checks on import, by design) |
| No suitable video (Video Required) | 0 |
| Publishers used | CBS News, CNBC International Live, Reuters |
| Embedding restrictions encountered | none (all three: oEmbed 200, `playableInEmbed: true`, available in ZA) |

### Per draft

1. **foldable-phone-repairability**. CBS News, "Apple confirms some reports of iPhone Duo cracking near the seam".
   - ID `qald7K5lkoU`, uploaded 26 Oct 2026, 3:00.
   - Directly about the event the story opens with.
   - NBC News `PwAq6RPd28o` is a verified backup.
2. **samsung-memory-record-profit**. CNBC International Live, "Samsung Electronics posts record third-quarter profit".
   - ID `S-rbeGYxWag`, 4:50.
   - About the results the story reports.
   - Arirang News `lZLchoyci28` is a backup.
3. **jse-ai-agent-controls**. Reuters, "Finance leaders weigh promise and risks of agentic AI".
   - ID `K64Uwn80CyE`, 19 Nov 2026, 1:58.
   - **Caveat:** the relevance is thematic. The video covers the Singapore FinTech Festival, not the JSE. Six searches found no JSE, Greenwood or TechCentral video about the agent trial. You may accept it or grant an exception.

## Batch 2: new football drafts (awaiting approval)

| | |
|---|---|
| Articles drafted | 2 |
| With a verified video | 2 |
| Awaiting verification / no suitable video | 0 / 0 |
| Publishers used | UEFA, SABC News |
| Embedding restrictions encountered | none. Many search results were unofficial re-uploads and were rejected |

4. **champions-league-matchday-5-real-madrid-perfect** (Champions League). UEFA, "EVERY Champions League Goal From Matchday 5 | Highlights", ID `uJUN2WCrxuU`.
5. **carling-knockout-final-soweto-derby-durban** (South African football). SABC News, "Battle for the Carling Knockout Cup", ID `k5mpuFJMDpw`. SuperSport's semi-final highlights (`jiqxaKbu3oM`) are a verified alternative.

Once approved, these two stories give the football section enough
published stories to appear on the site.

Each draft's `video` section records the searches made, the rejected
candidates and why, the concerns, and what you should check while watching
the video. You must watch each video before approving: automated checks
cannot judge relevance or confirm that an upload is the publisher's own.

## Batches 3–5: trending-topic drafts (awaiting approval)

| | |
|---|---|
| Articles drafted | 11 |
| With a verified video | 11 (live oEmbed check 4 December 2026: all verified, readiness clean) |
| No suitable video (Video Required) | 0. Stories with no official video were dropped instead (e.g. Apple App Store Awards) |
| Publishers used | Premier League, CAF TV, SuperSport, WION, BusinessDayTV, SAReserveBank, Engadget, SABC News |
| Embedding restrictions encountered | none on the chosen videos. SuperSport's CAF Awards clip is geo-limited to 49 countries (South Africa included) |

6. **premier-league-title-race-arsenal-lead-four** (Premier League). Premier League `_ySYnsbuXtE`.
7. **caf-champions-league-pirates-group-c-sundowns-out** (African football). CAF TV `Nid-M08gd0I`.
8. **post-quantum-encryption-warning-tech-giants** (AI). WION `ktxDU1h1Qv8`.
9. **bafana-bafana-afcon-2027-qualifiers-kenya** (international football). SuperSport `2RysFLcEYWY`.
10. **easyequities-cyberattack-what-we-know** (South Africa). BusinessDayTV `A5kQ8KWM8CY`.
11. **financial-regulators-ai-discussion-paper** (business). SAReserveBank `cZ2f1rmMCxQ`.
12. **spar-r127-million-software-write-off** (business). BusinessDayTV `TN1rVXKpqL4`.
13. **gemini-4-live-translate-launch** (AI). Engadget `moq-myNQKL4`. **Caveat:** the video only partly covers the story.
14. **caf-awards-2026-mokoena-sundowns** (African football). SuperSport `1UB7waiEFZA`, 39 seconds.
    - **Caveat:** the winners list comes from SuperSport/AFP only. Confirm it on cafonline.com.
15. **nersa-rooftop-solar-register-rules** (South Africa). SABC News `_GX3QXuR5ow`.
    - Rules read in the gazette text.
    - **Caveat:** the source link is a copy of the gazette hosted on another site. Swap in the official gpwonline link if you can.
16. **sarb-payments-vision-update-scorecard** (business). SAReserveBank `vxARlmfdxOw`.
    - **Caveat:** the video (Aug 2025) introduces the programme and predates the update.

Each draft records its sources, image credit and licence, research notes on anything not
independently confirmed, and the rejected video candidates.

## Batch 6: final nine drafts (awaiting approval)

| | |
|---|---|
| Articles drafted | 9 |
| With a verified video | 9 (live oEmbed check 4 December 2026: all verified, readiness clean) |
| No suitable video (Video Required) | 0. Dropped for weak sourcing or no publisher video: d6 school-portal breach, Icasa zero-rating portal, bitcoin quantum sell-off (single wire report) |
| Publishers used | CNBC Television, Rockstar Games, FIFA, The Star Kenya, DW News, Engineering News, NVIDIA, Newzroom Afrika, eNCA |
| Embedding restrictions encountered | none |

17. **openai-apple-countersuit-trade-secrets** (Apple). CNBC Television `xmqTNKoRg_g`.
18. **gta-vi-record-launch-what-take-two-confirmed** (business). Rockstar Games `rz1B4B2yBZY`.
    - **Caveat:** the video is a trailer for a mature-rated game, not news coverage.
19. **banyana-banyana-world-cup-playoffs-ecuador** (international football). FIFA `XNBENygo258`.
    - **Caveat:** the story needs updating after the Uzbekistan match on 5 December.
20. **benni-mccarthy-kenya-exit-fifa-claim** (African football). The Star Kenya `U3y846ZkhDo`.
21. **meta-smart-glasses-south-africa-privacy** (devices). DW News `P2jlRzBfzq8`.
    - **Caveat:** the video covers privacy in general, not the South African launch.
22. **valternative-r737m-electric-fleet-funding** (EV and mobility). Engineering News `7X37vv6OgQs`.
    - **Caveat:** the video is from 2025 and covers Uber's launch, not the funding round.
23. **nvidia-rtx-spark-desktops-on-sale** (devices). NVIDIA `_tsiWjmWEZ8`. The video is Nvidia's own promotional material.
24. **starlink-south-africa-icasa-notice** (South Africa). Newzroom Afrika `E6w-C0oKnpU`.
    - **Caveat:** the video is from 2025 and gives background only.
25. **el-nino-very-strong-south-africa-summer** (science). eNCA `zntDryfm1FQ`.
    - **Caveat:** the December WMO warning is attributed to SABC, because WMO's own December text was not found.

Also updated: **bafana-bafana-afcon-2027-qualifiers-kenya** no longer describes McCarthy as Kenya's current coach.

**Totals:**
- 25 drafts. Every one has a verified official video, and none is approved.
- Football section: 8 football drafts. Approving any 2 makes the section appear.
- Live `data/articles.js` is unchanged by this work.

### Batch 7 (4 December 2026)

26. **humanoid-robots-leave-the-lab-china-lg** (robotics). WION `ou7z6Dn-QgE` (1:18), changed from NBC News `RjPcC9uIS6U` (27 seconds) on 4 December 2026, because WION gives more context (the Zhuhai air show debut).
    - **Caveat:** the footage is from Chinese state television (CCTV).
27. **github-octoverse-2026-agents-start-40-percent-pull-requests** (software). GitHub `xbCa0aa4tRM`.
    - **Caveat:** the video is GitHub's Universe 2026 keynote recap, not the Octoverse data itself. No official Octoverse 2026 video exists. Kept after a second search on 4 December; creator-channel summaries were rejected.
28. **chowdeck-21-million-series-b-quick-commerce** (African innovation). Arise News `hUFP5cvkCNc`: CEO Femi Aluko interviewed about the $9 million round and expansion plans. Changed on 4 December 2026 from the company's own promotional video.
    - **Caveat:** it covers the 2025 round, not the Series B; no broadcaster had covered the Series B yet.
    - **Alternative:** Channels Television `hwBG4FfZXEY`.

**Updated totals:**
- 28 drafts. All 28 passed oEmbed, are embeddable and are available in ZA (checked 4 December 2026). None is approved.
- See `_docs/06-editorial-package-report.md` for the full package.
