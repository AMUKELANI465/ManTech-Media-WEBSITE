-- Mantech Media: mandatory video requirement.
-- Migration 0002: adds two columns. It does not alter or delete existing data.
--
-- video_check_json      The server's own last check of the story's YouTube
--                        videos (exists, embeddable, real channel and title),
--                        bound to the revision it checked. Written only by the
--                        Worker; editors cannot set it.
-- video_exception_json  An approver's explicit exception for a story that
--                        has no suitable video: who granted it, when, why and
--                        at which revision. NULL when there is no exception.
--
-- Apply with:
--   npx wrangler d1 migrations apply mantech-editorial --local    (development)
--   npx wrangler d1 migrations apply mantech-editorial --remote   (production, after review)

ALTER TABLE editorial_articles ADD COLUMN video_check_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE editorial_articles ADD COLUMN video_exception_json TEXT;
