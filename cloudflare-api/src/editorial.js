// @ts-check

// ==========================================================
// Editorial workflow: Researching → Draft → Awaiting Editorial Approval →
// (Changes Requested ↺) → Approved → Published, or Rejected.
//
// Rules enforced here, on the server:
//   - Every request is made by a signed-in Clerk user on an allowlist.
//     There is no API key, service token or automated route that can approve
//     or publish: approving and publishing require a user listed in
//     APPROVER_USER_IDS.
//   - Approval is bound to one exact revision. Any later edit withdraws the
//     approval and sends the story back to Draft.
//   - Publishing is only possible from Approved, and only for the approved
//     revision. Published and rejected stories cannot be edited here, and
//     there is no unpublish or delete route.
//   - Every change is written to an append-only event log and every content
//     revision is kept.
//
// "Published" here records the approver's decision. The public site is
// static: the approver exports the published record and adds it to
// data/articles.js (see scripts/import-approved.js in the website repo).
// ==========================================================

import { z } from "zod";
import { categories } from "./schemas.js";

export const STATUSES = /** @type {const} */ ([
    "researching",
    "draft",
    "awaiting_approval",
    "changes_requested",
    "approved",
    "published",
    "rejected"
]);

const EDITABLE_STATUSES = new Set([
    "researching",
    "draft",
    "changes_requested",
    "awaiting_approval",
    "approved"
]);

/**
 * @typedef {"editor" | "approver"} Role
 * @typedef {{ from: string[]; to: string; role: Role; noteRequired?: boolean; requiresReadiness?: boolean }} Transition
 */

/** @type {Record<string, Transition>} */
export const TRANSITIONS = {
    start_drafting: { from: ["researching"], to: "draft", role: "editor" },
    submit: { from: ["researching", "draft", "changes_requested"], to: "awaiting_approval", role: "editor", requiresReadiness: true },
    request_changes: { from: ["awaiting_approval", "approved"], to: "changes_requested", role: "approver", noteRequired: true },
    approve: { from: ["awaiting_approval"], to: "approved", role: "approver", requiresReadiness: true },
    publish: { from: ["approved"], to: "published", role: "approver", requiresReadiness: true },
    reject: { from: ["researching", "draft", "awaiting_approval", "changes_requested", "approved"], to: "rejected", role: "approver", noteRequired: true },
    reopen: { from: ["rejected"], to: "draft", role: "approver" }
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** @param {string} value */
function isHttpsURL(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && url.username === "" && url.password === "";
    } catch {
        return false;
    }
}

const httpsURL = z.string().trim().max(2048).refine(isHttpsURL, "Use an HTTPS URL.");

const imageLocation = z.string().trim().max(2048).refine(function (value) {
    return value === "" || isHttpsURL(value) || /^\/assets\/[A-Za-z0-9/_.-]+$/.test(value);
}, "Use an HTTPS image URL or a /assets/ path.");

export const IMAGE_RIGHTS = /** @type {const} */ ([
    "unverified",
    "owned",
    "licensed",
    "press-use",
    "public-domain",
    "creative-commons",
    "stock-licence"
]);

const blockSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("paragraph"), text: z.string().trim().min(1).max(4000) }).strict(),
    z.object({ type: z.literal("heading"), text: z.string().trim().min(1).max(200) }).strict(),
    z.object({ type: z.literal("subheading"), text: z.string().trim().min(1).max(200) }).strict(),
    z.object({ type: z.literal("note"), text: z.string().trim().min(1).max(1200) }).strict(),
    z.object({
        type: z.literal("quote"),
        text: z.string().trim().min(1).max(1200),
        attribution: z.string().trim().min(2).max(200),
        url: httpsURL.optional()
    }).strict(),
    z.object({
        type: z.literal("list"),
        items: z.array(z.string().trim().min(1).max(600)).min(1).max(20)
    }).strict(),
    z.object({
        type: z.literal("source"),
        text: z.string().trim().min(3).max(300),
        url: httpsURL
    }).strict(),
    z.object({
        type: z.literal("video"),
        provider: z.literal("youtube"),
        id: z.string().regex(YOUTUBE_ID, "Use the 11-character YouTube video ID."),
        title: z.string().trim().min(3).max(200),
        publisher: z.string().trim().min(2).max(120),
        channelUrl: httpsURL.optional(),
        // The video's YouTube page. Optional because it follows from the ID;
        // if given it must point at the same video.
        url: httpsURL.optional(),
        // Why this video belongs in this story (checked by the approver).
        relevance: z.string().trim().max(600).optional(),
        // Attribution line shown with the video. Derived from the title and
        // channel when omitted.
        attribution: z.string().trim().max(300).optional()
        // No "verification" field: verification is written by the server
        // only (see verifyVideos), so a client cannot mark a video verified.
    }).strict()
]);

const imageSchema = z.object({
    url: imageLocation.default(""),
    alt: z.string().trim().max(300).default(""),
    creditText: z.string().trim().max(200).default(""),
    creditUrl: z.union([httpsURL, z.literal("")]).default(""),
    rights: z.enum(IMAGE_RIGHTS).default("unverified")
}).strict();

const articleFields = {
    title: z.string().trim().max(140),
    description: z.string().trim().max(200),
    category: z.enum(categories),
    topics: z.array(z.enum(categories)).max(6),
    content: z.array(blockSchema).max(150),
    image: imageSchema,
    researchNotes: z.string().max(20000),
    aiAssisted: z.boolean()
};

export const createArticleSchema = z.object({
    id: z.string().trim().min(3).max(80).regex(SLUG, "Use a lowercase URL slug."),
    status: z.enum(["researching", "draft"]).default("draft"),
    title: articleFields.title.default(""),
    description: articleFields.description.default(""),
    category: articleFields.category,
    topics: articleFields.topics.default([]),
    content: articleFields.content.default([]),
    image: imageSchema.default({ url: "", alt: "", creditText: "", creditUrl: "", rights: "unverified" }),
    researchNotes: articleFields.researchNotes.default(""),
    aiAssisted: articleFields.aiAssisted.default(false)
}).strict();

export const updateArticleSchema = z.object({
    revision: z.number().int().positive(),
    title: articleFields.title.optional(),
    description: articleFields.description.optional(),
    category: articleFields.category.optional(),
    topics: articleFields.topics.optional(),
    content: articleFields.content.optional(),
    image: imageSchema.optional(),
    researchNotes: articleFields.researchNotes.optional(),
    aiAssisted: articleFields.aiAssisted.optional()
}).strict();

export const transitionSchema = z.object({
    action: z.enum(/** @type {[string, ...string[]]} */ (Object.keys(TRANSITIONS))),
    revision: z.number().int().positive(),
    note: z.string().trim().max(4000).default("")
}).strict();

export const commentSchema = z.object({
    note: z.string().trim().min(1).max(4000)
}).strict();

export const videoExceptionSchema = z.object({
    grant: z.boolean(),
    revision: z.number().int().positive(),
    note: z.string().trim().max(4000).default("")
}).strict();

/**
 * @typedef {{
 *   id: string; status: string; revision: number; title: string; description: string;
 *   category: string; topics: string[]; content: any[]; image: z.infer<typeof imageSchema>;
 *   researchNotes: string; aiAssisted: boolean; createdBy: string; createdAt: string;
 *   updatedBy: string; updatedAt: string; approvedBy: string | null; approvedAt: string | null;
 *   approvedRevision: number | null; publishedBy: string | null; publishedAt: string | null;
 *   videoCheck: VideoCheck | null; videoException: VideoException | null
 * }} EditorialArticle
 *
 * @typedef {{ id: string; status: "verified" | "invalid" | "not_found" | "not_embeddable" | "publisher_mismatch" | "title_mismatch" | "check_failed";
 *   channel: string; channelUrl: string; youtubeTitle: string; problems: string[] }} VideoResult
 * @typedef {{ status: "verified" | "missing" | "unverified"; checkedAt: string; revision: number; videos: VideoResult[] }} VideoCheck
 * @typedef {{ grantedBy: string; grantedAt: string; revision: number; note: string }} VideoException
 * @typedef {(id: string) => Promise<{ ok: true; authorName: string; authorUrl: string; title: string } | { ok: false; reason: "not_found" | "not_embeddable" | "error" }>} VideoLookup
 */

/** @param {Record<string, any>} row @returns {EditorialArticle} */
export function rowToArticle(row) {
    return {
        id: row.id,
        status: row.status,
        revision: Number(row.revision),
        title: row.title,
        description: row.description,
        category: row.category,
        topics: JSON.parse(row.topics_json || "[]"),
        content: JSON.parse(row.content_json || "[]"),
        image: JSON.parse(row.image_json || "{}"),
        researchNotes: row.research_notes,
        aiAssisted: Number(row.ai_assisted) === 1,
        createdBy: row.created_by,
        createdAt: row.created_at,
        updatedBy: row.updated_by,
        updatedAt: row.updated_at,
        approvedBy: row.approved_by ?? null,
        approvedAt: row.approved_at ?? null,
        approvedRevision: row.approved_revision == null ? null : Number(row.approved_revision),
        publishedBy: row.published_by ?? null,
        publishedAt: row.published_at ?? null,
        videoCheck: parseJSON(row.video_check_json),
        videoException: parseJSON(row.video_exception_json)
    };
}

/** @param {unknown} value */
function parseJSON(value) {
    if (typeof value !== "string" || value === "") {
        return null;
    }
    try {
        const parsed = JSON.parse(value);
        return parsed && typeof parsed === "object" && Object.keys(parsed).length ? parsed : null;
    } catch {
        return null;
    }
}

// ----------------------------------------------------------
// Video requirement
// ----------------------------------------------------------
// Every new story needs at least one relevant YouTube video from the
// original publisher, verified by the server itself through YouTube's
// oEmbed endpoint (which answers 404 for missing videos and 401 when the
// owner has disabled embedding or the video is private). The approver
// judges relevance and whether the channel is the genuine rights holder;
// the server checks that the video exists, can be embedded, and that the
// channel and title recorded in the draft are the real ones.
// A story without a suitable video stays "Video Required" unless an
// approver grants an explicit, logged exception.

/** @param {string} value */
function normalise(value) {
    return String(value || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");
}

/** @param {string} url */
function youtubeIdFromURL(url) {
    try {
        const parsed = new URL(url);
        const host = parsed.hostname.replace(/^www\.|^m\./, "");
        if (host === "youtube.com" && parsed.pathname === "/watch") {
            return parsed.searchParams.get("v") || "";
        }
        if (host === "youtu.be") {
            return parsed.pathname.slice(1);
        }
    } catch {
        return "";
    }
    return "";
}

/**
 * @param {any} block
 * @param {string} channel
 */
export function videoAttribution(block, channel) {
    return block.attribution || `Video: "${block.title}" by ${channel || block.publisher}, via YouTube. Not Mantech Media footage.`;
}

/**
 * Check every video block in a story against YouTube. Never trusts the
 * client: the result is computed here and stored by the server.
 * @param {EditorialArticle} article
 * @param {VideoLookup | undefined} lookup
 * @param {string} now
 * @returns {Promise<VideoCheck>}
 */
export async function verifyVideos(article, lookup, now) {
    const blocks = article.content.filter(function (block) {
        return block.type === "video";
    });
    /** @type {VideoResult[]} */
    const videos = [];

    for (const block of blocks) {
        /** @type {VideoResult} */
        const result = { id: block.id, status: "verified", channel: "", channelUrl: "", youtubeTitle: "", problems: [] };

        if (block.provider !== "youtube" || !YOUTUBE_ID.test(String(block.id || ""))) {
            result.problems.push("Use provider youtube and an 11-character YouTube video ID.");
        }
        if (!block.title || !block.publisher) {
            result.problems.push("Record the video title and the original publisher.");
        }
        if (block.url && youtubeIdFromURL(block.url) !== block.id) {
            result.problems.push("The video URL does not point at the same video ID.");
        }
        if (String(block.relevance || "").trim().length < 20) {
            result.problems.push("Explain in at least 20 characters why this video is relevant to the story.");
        }
        if (result.problems.length) {
            result.status = "invalid";
            videos.push(result);
            continue;
        }

        /** @type {Awaited<ReturnType<VideoLookup>>} */
        let found;
        try {
            found = lookup ? await lookup(block.id) : { ok: false, reason: "error" };
        } catch {
            found = { ok: false, reason: "error" };
        }

        if (!found.ok) {
            result.status = found.reason === "not_found" ? "not_found" : found.reason === "not_embeddable" ? "not_embeddable" : "check_failed";
            result.problems.push(
                found.reason === "not_found"
                    ? "YouTube says this video does not exist or has been removed."
                    : found.reason === "not_embeddable"
                        ? "YouTube refuses to embed this video (embedding disabled by the owner, or the video is private). Choose another video; do not work around the restriction."
                        : "Could not reach YouTube to verify this video. Try the check again later."
            );
            videos.push(result);
            continue;
        }

        result.channel = found.authorName;
        result.channelUrl = found.authorUrl;
        result.youtubeTitle = found.title;

        if (normalise(found.authorName) !== normalise(block.publisher)) {
            result.status = "publisher_mismatch";
            result.problems.push(`YouTube says this video belongs to the channel "${found.authorName}", not "${block.publisher}". Credit the real channel, and use the original publisher's upload.`);
        } else if (normalise(found.title) !== normalise(block.title)) {
            result.status = "title_mismatch";
            result.problems.push(`Use the video's actual YouTube title: "${found.title}".`);
        }

        videos.push(result);
    }

    const verified = videos.filter(function (video) {
        return video.status === "verified";
    });

    return {
        status: videos.length === 0 ? "missing" : verified.length === videos.length ? "verified" : "unverified",
        checkedAt: now,
        revision: article.revision,
        videos
    };
}

/**
 * Video problems for readiness. Uses a check only if it is for the current
 * revision.
 * @param {EditorialArticle} article
 * @param {VideoCheck | null} check
 */
export function videoProblems(article, check) {
    const hasVideo = article.content.some(function (block) {
        return block.type === "video";
    });

    if (!hasVideo) {
        return article.videoException
            ? []
            : ["Video Required: add at least one relevant, embeddable video from the original publisher (or ask an approver for an exception if none exists)."];
    }
    if (!check || check.revision !== article.revision) {
        return ["Video not yet verified: run the video check for this revision."];
    }
    if (check.status !== "verified") {
        return check.videos.flatMap(function (video) {
            return video.problems.map(function (problem) {
                return `Video ${video.id}: ${problem}`;
            });
        });
    }
    return [];
}

/** @param {EditorialArticle} article */
export function videoLabel(article) {
    const hasVideo = article.content.some(function (block) {
        return block.type === "video";
    });
    if (!hasVideo) {
        return article.videoException ? "exception" : "video_required";
    }
    const check = article.videoCheck;
    if (!check || check.revision !== article.revision) {
        return "unchecked";
    }
    return check.status === "verified" ? "verified" : "unverified";
}

/**
 * What must be true before a story can be submitted, approved or published.
 * @param {EditorialArticle} article
 * @param {string} action
 * @param {VideoCheck | null} [videoCheck] defaults to the stored check
 */
export function readinessProblems(article, action, videoCheck) {
    const problems = [];
    const paragraphs = article.content.filter(function (block) {
        return block.type === "paragraph";
    });
    const sources = article.content.filter(function (block) {
        return block.type === "source";
    });
    const words = paragraphs.reduce(function (total, block) {
        return total + String(block.text).split(/\s+/).filter(Boolean).length;
    }, 0);

    if (article.title.length < 10) {
        problems.push("Add a headline of at least 10 characters.");
    }
    if (article.description.length < 50 || article.description.length > 160) {
        problems.push("Write a 50–160 character summary.");
    }
    if (paragraphs.length < 3) {
        problems.push("Add at least three body paragraphs.");
    }
    if (words < 250) {
        problems.push("The story body is very short (under 250 words); add substance or reconsider whether it should be a story.");
    }
    if (sources.length === 0) {
        problems.push("List at least one source.");
    }
    if (!article.image.url) {
        problems.push("Add a featured image.");
    } else {
        if (!article.image.alt) {
            problems.push("Add descriptive alt text for the image.");
        }
        if (!article.image.creditText) {
            problems.push("Add an image credit.");
        }
        if (action !== "submit" && article.image.rights === "unverified") {
            problems.push("Image rights are unverified. Confirm the licence or permission, or replace the image, before approval.");
        }
    }

    // The video requirement applies at submission, approval and publication:
    // a story without a verified video stays in Draft as "Video Required".
    problems.push(...videoProblems(article, videoCheck === undefined ? article.videoCheck : videoCheck));

    return problems;
}

/**
 * @param {EditorialArticle} article
 * @param {string} actor
 * @param {string} now
 */
function snapshot(article, actor, now) {
    return JSON.stringify({
        title: article.title,
        description: article.description,
        category: article.category,
        topics: article.topics,
        content: article.content,
        image: article.image,
        researchNotes: article.researchNotes,
        aiAssisted: article.aiAssisted,
        savedBy: actor,
        savedAt: now
    });
}

/**
 * @param {D1Database} db
 * @param {string} id
 */
export async function getArticle(db, id) {
    const row = await db.prepare("SELECT * FROM editorial_articles WHERE id = ?").bind(id).first();
    return row ? rowToArticle(row) : null;
}

/**
 * @param {D1Database} db
 * @param {{ articleId: string; actor: string; action: string; fromStatus?: string | null; toStatus?: string | null; revision?: number | null; note?: string; now: string }} event
 */
function eventStatement(db, event) {
    return db.prepare(
        "INSERT INTO editorial_events (article_id, actor, action, from_status, to_status, revision, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(
        event.articleId,
        event.actor,
        event.action,
        event.fromStatus ?? null,
        event.toStatus ?? null,
        event.revision ?? null,
        event.note ?? "",
        event.now
    );
}

/**
 * @param {D1Database} db
 * @param {z.infer<typeof createArticleSchema>} input
 * @param {string} actor
 * @param {string} now
 * @returns {Promise<{ ok: true; article: EditorialArticle } | { ok: false; status: number; code: string; message: string }>}
 */
export async function createArticle(db, input, actor, now) {
    const existing = await db.prepare("SELECT id FROM editorial_articles WHERE id = ?").bind(input.id).first();

    if (existing) {
        return { ok: false, status: 409, code: "article_exists", message: "A story with this ID already exists. Choose another slug." };
    }

    /** @type {EditorialArticle} */
    const article = {
        id: input.id,
        status: input.status,
        revision: 1,
        title: input.title,
        description: input.description,
        category: input.category,
        topics: input.topics,
        content: input.content,
        image: input.image,
        researchNotes: input.researchNotes,
        aiAssisted: input.aiAssisted,
        createdBy: actor,
        createdAt: now,
        updatedBy: actor,
        updatedAt: now,
        approvedBy: null,
        approvedAt: null,
        approvedRevision: null,
        publishedBy: null,
        publishedAt: null,
        videoCheck: null,
        videoException: null
    };

    await db.batch([
        db.prepare(
            `INSERT INTO editorial_articles
                (id, status, revision, title, description, category, topics_json, content_json, image_json,
                 research_notes, ai_assisted, created_by, created_at, updated_by, updated_at)
             VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
            article.id, article.status, article.title, article.description, article.category,
            JSON.stringify(article.topics), JSON.stringify(article.content), JSON.stringify(article.image),
            article.researchNotes, article.aiAssisted ? 1 : 0, actor, now, actor, now
        ),
        db.prepare(
            "INSERT INTO editorial_revisions (article_id, revision, snapshot_json, author, created_at) VALUES (?, 1, ?, ?, ?)"
        ).bind(article.id, snapshot(article, actor, now), actor, now),
        eventStatement(db, { articleId: article.id, actor, action: "create", toStatus: article.status, revision: 1, now })
    ]);

    return { ok: true, article };
}

/**
 * @param {D1Database} db
 * @param {string} id
 * @param {z.infer<typeof updateArticleSchema>} input
 * @param {string} actor
 * @param {string} now
 */
export async function updateArticle(db, id, input, actor, now) {
    const current = await getArticle(db, id);

    if (!current) {
        return { ok: false, status: 404, code: "not_found", message: "Story not found." };
    }
    if (!EDITABLE_STATUSES.has(current.status)) {
        return {
            ok: false,
            status: 409,
            code: "article_locked",
            message: current.status === "published"
                ? "Published stories are locked here. Corrections to the live story are made in the site repository and noted on the story."
                : "Rejected stories are locked. An approver can reopen it as a draft."
        };
    }
    if (input.revision !== current.revision) {
        return { ok: false, status: 409, code: "revision_conflict", message: `This story has changed (now revision ${current.revision}). Reload before saving.` };
    }

    /** @type {EditorialArticle} */
    const next = {
        ...current,
        title: input.title ?? current.title,
        description: input.description ?? current.description,
        category: input.category ?? current.category,
        topics: input.topics ?? current.topics,
        content: input.content ?? current.content,
        image: input.image ?? current.image,
        researchNotes: input.researchNotes ?? current.researchNotes,
        aiAssisted: input.aiAssisted ?? current.aiAssisted,
        revision: current.revision + 1,
        updatedBy: actor,
        updatedAt: now
    };

    // Editing after submission or approval withdraws it: the approver must
    // review the new revision.
    const withdraws = current.status === "awaiting_approval" || current.status === "approved";
    if (withdraws) {
        next.status = "draft";
        next.approvedBy = null;
        next.approvedAt = null;
        next.approvedRevision = null;
    }

    const result = await db.prepare(
        `UPDATE editorial_articles
            SET status = ?, revision = ?, title = ?, description = ?, category = ?, topics_json = ?,
                content_json = ?, image_json = ?, research_notes = ?, ai_assisted = ?,
                updated_by = ?, updated_at = ?, approved_by = ?, approved_at = ?, approved_revision = ?
          WHERE id = ? AND revision = ? AND status = ?`
    ).bind(
        next.status, next.revision, next.title, next.description, next.category, JSON.stringify(next.topics),
        JSON.stringify(next.content), JSON.stringify(next.image), next.researchNotes, next.aiAssisted ? 1 : 0,
        actor, now, next.approvedBy, next.approvedAt, next.approvedRevision,
        id, current.revision, current.status
    ).run();

    if (!result.meta || result.meta.changes !== 1) {
        return { ok: false, status: 409, code: "revision_conflict", message: "This story changed while you were saving. Reload and try again." };
    }

    await db.batch([
        db.prepare(
            "INSERT INTO editorial_revisions (article_id, revision, snapshot_json, author, created_at) VALUES (?, ?, ?, ?, ?)"
        ).bind(id, next.revision, snapshot(next, actor, now), actor, now),
        eventStatement(db, {
            articleId: id,
            actor,
            action: withdraws ? "edit_withdrew_submission" : "edit",
            fromStatus: current.status,
            toStatus: next.status,
            revision: next.revision,
            now
        })
    ]);

    return { ok: true, article: next };
}

/**
 * @param {D1Database} db
 * @param {string} id
 * @param {z.infer<typeof transitionSchema>} input
 * @param {{ userId: string; roles: Set<Role> }} user
 * @param {string} now
 * @param {{ lookupVideo?: VideoLookup }} [options]
 */
export async function transitionArticle(db, id, input, user, now, options = {}) {
    const transition = TRANSITIONS[input.action];
    const current = await getArticle(db, id);

    if (!current) {
        return { ok: false, status: 404, code: "not_found", message: "Story not found." };
    }
    if (!user.roles.has(transition.role)) {
        return {
            ok: false,
            status: 403,
            code: "approver_required",
            message: "Only an authorised approver can do this."
        };
    }
    if (!transition.from.includes(current.status)) {
        return {
            ok: false,
            status: 409,
            code: "invalid_transition",
            message: `A story that is "${current.status.replace(/_/g, " ")}" cannot be ${input.action.replace(/_/g, " ")}ed.`
        };
    }
    if (input.revision !== current.revision) {
        return {
            ok: false,
            status: 409,
            code: "revision_conflict",
            message: `You reviewed revision ${input.revision}, but the story is now revision ${current.revision}. Review the latest version first.`
        };
    }
    if (transition.noteRequired && !input.note) {
        return { ok: false, status: 400, code: "note_required", message: "Add a note explaining what needs to change or why." };
    }
    if (input.action === "publish" && current.approvedRevision !== current.revision) {
        return { ok: false, status: 409, code: "approval_mismatch", message: "Only the exact approved revision can be published." };
    }
    if (transition.requiresReadiness) {
        // Re-check videos live at every gate: a video can be removed or have
        // embedding switched off after it was first checked.
        const check = await verifyVideos(current, options.lookupVideo, now);
        await storeVideoCheck(db, current, check);
        current.videoCheck = check;
        const problems = readinessProblems(current, input.action, check);
        if (problems.length) {
            return { ok: false, status: 422, code: "not_ready", message: problems.join(" "), problems };
        }
    }

    const sets = ["status = ?", "updated_at = ?"];
    /** @type {(string | number | null)[]} */
    const values = [transition.to, now];

    if (input.action === "approve") {
        sets.push("approved_by = ?", "approved_at = ?", "approved_revision = ?");
        values.push(user.userId, now, current.revision);
    } else if (input.action === "publish") {
        sets.push("published_by = ?", "published_at = ?");
        values.push(user.userId, now);
    } else if (input.action !== "reject") {
        sets.push("approved_by = NULL", "approved_at = NULL", "approved_revision = NULL");
    }

    let guard = "WHERE id = ? AND status = ? AND revision = ?";
    values.push(id, current.status, current.revision);

    if (input.action === "publish") {
        guard += " AND approved_revision = revision";
    }

    const result = await db.prepare(
        `UPDATE editorial_articles SET ${sets.join(", ")} ${guard}`
    ).bind(...values).run();

    if (!result.meta || result.meta.changes !== 1) {
        return { ok: false, status: 409, code: "revision_conflict", message: "This story changed during your action. Reload and try again." };
    }

    await eventStatement(db, {
        articleId: id,
        actor: user.userId,
        action: input.action,
        fromStatus: current.status,
        toStatus: transition.to,
        revision: current.revision,
        note: input.note,
        now
    }).run();

    const article = await getArticle(db, id);
    return { ok: true, article };
}

/**
 * @param {D1Database} db
 * @param {EditorialArticle} article
 * @param {VideoCheck} check
 */
async function storeVideoCheck(db, article, check) {
    await db.prepare(
        "UPDATE editorial_articles SET video_check_json = ? WHERE id = ? AND revision = ?"
    ).bind(JSON.stringify(check), article.id, check.revision).run();
}

/**
 * Run the video check on request (any editor) and store the result.
 * Does not change status or revision.
 * @param {D1Database} db
 * @param {string} id
 * @param {string} actor
 * @param {string} now
 * @param {VideoLookup | undefined} lookupVideo
 */
export async function checkArticleVideos(db, id, actor, now, lookupVideo) {
    const current = await getArticle(db, id);
    if (!current) {
        return { ok: false, status: 404, code: "not_found", message: "Story not found." };
    }
    const check = await verifyVideos(current, lookupVideo, now);
    await storeVideoCheck(db, current, check);
    await eventStatement(db, {
        articleId: id,
        actor,
        action: "video_check",
        revision: current.revision,
        note: `Video check: ${check.status}${check.videos.length ? ` (${check.videos.map(function (video) {
            return `${video.id} ${video.status}`;
        }).join(", ")})` : ""}`,
        now
    }).run();
    return { ok: true, article: { ...current, videoCheck: check } };
}

/**
 * Grant or revoke an exception to the video requirement. Approvers only,
 * with a reason, logged. There is no automated route to this.
 * @param {D1Database} db
 * @param {string} id
 * @param {z.infer<typeof videoExceptionSchema>} input
 * @param {{ userId: string; roles: Set<Role> }} user
 * @param {string} now
 */
export async function setVideoException(db, id, input, user, now) {
    const current = await getArticle(db, id);
    if (!current) {
        return { ok: false, status: 404, code: "not_found", message: "Story not found." };
    }
    if (!user.roles.has("approver")) {
        return { ok: false, status: 403, code: "approver_required", message: "Only an authorised approver can grant or revoke a video exception." };
    }
    if (!EDITABLE_STATUSES.has(current.status)) {
        return { ok: false, status: 409, code: "article_locked", message: "Published and rejected stories cannot be changed here." };
    }
    if (input.revision !== current.revision) {
        return { ok: false, status: 409, code: "revision_conflict", message: `The story is now revision ${current.revision}. Review the latest version first.` };
    }
    if (input.grant && !input.note) {
        return { ok: false, status: 400, code: "note_required", message: "Explain why no suitable video can be used (searches made, sources checked)." };
    }

    /** @type {VideoException | null} */
    const exception = input.grant
        ? { grantedBy: user.userId, grantedAt: now, revision: current.revision, note: input.note }
        : null;

    const result = await db.prepare(
        "UPDATE editorial_articles SET video_exception_json = ? WHERE id = ? AND revision = ?"
    ).bind(exception ? JSON.stringify(exception) : null, id, current.revision).run();

    if (!result.meta || result.meta.changes !== 1) {
        return { ok: false, status: 409, code: "revision_conflict", message: "This story changed during your action. Reload and try again." };
    }

    await eventStatement(db, {
        articleId: id,
        actor: user.userId,
        action: input.grant ? "video_exception_granted" : "video_exception_revoked",
        revision: current.revision,
        note: input.note,
        now
    }).run();

    return { ok: true, article: { ...current, videoException: exception } };
}

/**
 * @param {D1Database} db
 * @param {string} id
 * @param {string} note
 * @param {string} actor
 * @param {string} now
 */
export async function addComment(db, id, note, actor, now) {
    const current = await getArticle(db, id);
    if (!current) {
        return { ok: false, status: 404, code: "not_found", message: "Story not found." };
    }
    await eventStatement(db, { articleId: id, actor, action: "comment", revision: current.revision, note, now }).run();
    return { ok: true, article: current };
}

/**
 * @param {D1Database} db
 * @param {string | null} status
 */
export async function listArticles(db, status) {
    const columns = "id, status, revision, title, category, ai_assisted, updated_by, updated_at, approved_revision, content_json, video_check_json, video_exception_json";
    const query = status
        ? db.prepare(`SELECT ${columns} FROM editorial_articles WHERE status = ? ORDER BY updated_at DESC LIMIT 200`).bind(status)
        : db.prepare(`SELECT ${columns} FROM editorial_articles ORDER BY updated_at DESC LIMIT 200`);
    const { results } = await query.all();

    return results.map(function (row) {
        return {
            id: row.id,
            status: row.status,
            revision: Number(row.revision),
            title: row.title,
            category: row.category,
            aiAssisted: Number(row.ai_assisted) === 1,
            updatedBy: row.updated_by,
            updatedAt: row.updated_at,
            approvedRevision: row.approved_revision == null ? null : Number(row.approved_revision),
            video: videoLabel(/** @type {EditorialArticle} */ ({
                revision: Number(row.revision),
                content: JSON.parse(String(row.content_json || "[]")),
                videoCheck: parseJSON(row.video_check_json),
                videoException: parseJSON(row.video_exception_json)
            }))
        };
    });
}

/**
 * @param {D1Database} db
 * @param {string} id
 */
export async function listEvents(db, id) {
    const { results } = await db.prepare(
        "SELECT actor, action, from_status, to_status, revision, note, created_at FROM editorial_events WHERE article_id = ? ORDER BY id ASC"
    ).bind(id).all();

    return results.map(function (row) {
        return {
            actor: row.actor,
            action: row.action,
            fromStatus: row.from_status,
            toStatus: row.to_status,
            revision: row.revision == null ? null : Number(row.revision),
            note: row.note,
            createdAt: row.created_at
        };
    });
}

/**
 * Shape a published story exactly as data/articles.js expects it.
 * @param {EditorialArticle} article
 * @param {Record<string, string>} categoryNames
 */
export function exportPublishedRecord(article, categoryNames) {
    const words = article.content
        .filter(function (block) {
            return block.type === "paragraph" || block.type === "heading";
        })
        .reduce(function (total, block) {
            return total + String(block.text).split(/\s+/).filter(Boolean).length;
        }, 0);

    return {
        id: article.id,
        title: article.title,
        description: article.description,
        category: article.category,
        categoryName: categoryNames[article.category] || article.category,
        ...(article.topics.length ? { topics: article.topics } : {}),
        date: String(article.publishedAt || "").slice(0, 10),
        readTime: `${Math.max(1, Math.ceil(words / 220))} min read`,
        image: article.image.url,
        imageAlt: article.image.alt,
        imageCredit: {
            text: article.image.creditText,
            ...(article.image.creditUrl ? { url: article.image.creditUrl } : {}),
            rights: article.image.rights
        },
        content: article.content.map(function (block) {
            if (block.type !== "video") {
                return block;
            }
            // Attach the server's verification for this exact revision. A
            // video without it fails validate-articles.js on the site.
            const check = article.videoCheck && article.videoCheck.revision === article.revision
                ? article.videoCheck.videos.find(function (video) {
                    return video.id === block.id && video.status === "verified";
                })
                : null;
            return {
                ...block,
                url: block.url || `https://www.youtube.com/watch?v=${block.id}`,
                ...(check && check.channelUrl ? { channelUrl: check.channelUrl } : {}),
                attribution: videoAttribution(block, check ? check.channel : ""),
                ...(check ? {
                    verification: {
                        status: "verified",
                        checkedAt: String(article.videoCheck && article.videoCheck.checkedAt).slice(0, 10),
                        embeddable: true,
                        method: "youtube-oembed",
                        channel: check.channel
                    }
                } : {})
            };
        }),
        editorial: {
            status: "published",
            revision: article.revision,
            approvedBy: article.approvedBy,
            approvedAt: article.approvedAt,
            publishedAt: article.publishedAt,
            aiAssisted: article.aiAssisted,
            ...(article.videoException ? {
                videoException: {
                    approvedBy: article.videoException.grantedBy,
                    approvedAt: article.videoException.grantedAt,
                    note: article.videoException.note
                }
            } : {})
        }
    };
}
