-- Mantech Media editorial workflow and ManTech Reactions.
-- Migration 0001: creates new tables only. It does not alter or delete
-- anything, and the public article archive (data/articles.js in the website
-- repository) is not stored here.
--
-- Apply with:
--   npx wrangler d1 migrations apply mantech-editorial --local    (development)
--   npx wrangler d1 migrations apply mantech-editorial --remote   (production, after review)

-- One row per story in the editorial pipeline.
-- status values and allowed transitions are enforced by src/editorial.js;
-- the CHECK constraint is a second line of defence.
CREATE TABLE IF NOT EXISTS editorial_articles (
    id                TEXT PRIMARY KEY,            -- URL slug, also the public article ID
    status            TEXT NOT NULL CHECK (status IN (
                          'researching',
                          'draft',
                          'awaiting_approval',
                          'changes_requested',
                          'approved',
                          'published',
                          'rejected'
                      )),
    revision          INTEGER NOT NULL DEFAULT 1,  -- increases on every content edit
    title             TEXT NOT NULL DEFAULT '',
    description       TEXT NOT NULL DEFAULT '',
    category          TEXT NOT NULL,
    topics_json       TEXT NOT NULL DEFAULT '[]',
    content_json      TEXT NOT NULL DEFAULT '[]',  -- article blocks, including sources
    image_json        TEXT NOT NULL DEFAULT '{}',  -- url, alt, credit, rights status
    research_notes    TEXT NOT NULL DEFAULT '',    -- private: angle, verification log
    ai_assisted       INTEGER NOT NULL DEFAULT 0 CHECK (ai_assisted IN (0, 1)),
    created_by        TEXT NOT NULL,
    created_at        TEXT NOT NULL,
    updated_by        TEXT NOT NULL,
    updated_at        TEXT NOT NULL,
    approved_by       TEXT,
    approved_at       TEXT,
    approved_revision INTEGER,                     -- approval is bound to one exact revision
    published_by      TEXT,
    published_at      TEXT
);

CREATE INDEX IF NOT EXISTS editorial_articles_status
    ON editorial_articles (status, updated_at);

-- Every saved version of a story, so edits and reviews can be compared.
CREATE TABLE IF NOT EXISTS editorial_revisions (
    article_id    TEXT NOT NULL REFERENCES editorial_articles (id),
    revision      INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    author        TEXT NOT NULL,
    created_at    TEXT NOT NULL,
    PRIMARY KEY (article_id, revision)
);

-- Append-only audit log of workflow actions and editor comments.
CREATE TABLE IF NOT EXISTS editorial_events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id  TEXT NOT NULL REFERENCES editorial_articles (id),
    actor       TEXT NOT NULL,
    action      TEXT NOT NULL,
    from_status TEXT,
    to_status   TEXT,
    revision    INTEGER,
    note        TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS editorial_events_article
    ON editorial_events (article_id, id);

-- ManTech Reactions: at most one reaction per (story, anonymous voter).
-- voter_hash is an HMAC of a random browser token; no IP address, account
-- or other personal identifier is stored.
CREATE TABLE IF NOT EXISTS reactions (
    article_id TEXT NOT NULL,
    voter_hash TEXT NOT NULL,
    reaction   TEXT NOT NULL CHECK (reaction IN (
                   'interesting',
                   'insightful',
                   'surprising',
                   'inspiring',
                   'concerning'
               )),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (article_id, voter_hash)
);

CREATE INDEX IF NOT EXISTS reactions_by_article
    ON reactions (article_id, reaction);
