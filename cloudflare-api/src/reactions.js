// @ts-check

// ==========================================================
// ManTech Reactions API
//   GET /api/reactions?article=<id>   → counts + this voter's reaction
//   PUT /api/reactions?article=<id>   → { reaction: "insightful" | null }
//
// - Anonymous: the browser sends a random token in X-Reaction-Voter. Only
//   HMAC-SHA256(REACTION_HASH_SECRET, token) is stored, never the token,
//   an IP address or an account.
// - One reaction per (story, voter): PUT replaces the previous reaction;
//   null removes it. Counts are computed from stored rows, so they always
//   equal the number of real reactions.
// - Only published story IDs are accepted (the static site publishes
//   data/article-ids.json from scripts/build-site.js).
// - PUT is rate-limited per IP with a Cloudflare rate-limit binding.
// ==========================================================

export const REACTIONS = /** @type {const} */ ([
    "interesting",
    "insightful",
    "surprising",
    "inspiring",
    "concerning"
]);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VOTER = /^[A-Za-z0-9-]{20,64}$/;
const ID_CACHE_MS = 10 * 60 * 1000;

/** @type {{ site: string; loadedAt: number; ids: Set<string> } | null} */
let publishedIdCache = null;

/** For tests. */
export function resetPublishedIdCache() {
    publishedIdCache = null;
}

/**
 * @param {string} siteURL
 * @returns {Promise<Set<string> | null>}
 */
async function publishedIds(siteURL) {
    const now = Date.now();

    if (publishedIdCache && publishedIdCache.site === siteURL && now - publishedIdCache.loadedAt < ID_CACHE_MS) {
        return publishedIdCache.ids;
    }

    try {
        const response = await fetch(new URL("/data/article-ids.json", siteURL), {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(5000),
            cf: { cacheTtl: 300 }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const payload = /** @type {{ ids?: unknown }} */ (await response.json());
        const ids = Array.isArray(payload.ids)
            ? payload.ids.filter(function (id) {
                return typeof id === "string" && SLUG.test(id);
            })
            : [];

        publishedIdCache = { site: siteURL, loadedAt: now, ids: new Set(ids) };
        return publishedIdCache.ids;
    } catch (error) {
        console.error("Could not load published article IDs", error instanceof Error ? error.name : "UnknownError");
        // Fall back to the last good list rather than failing open.
        return publishedIdCache ? publishedIdCache.ids : null;
    }
}

/**
 * @param {string} secret
 * @param {string} voter
 */
async function voterHash(secret, voter) {
    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
    );
    const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(voter));

    return [...new Uint8Array(signature)]
        .map(function (byte) {
            return byte.toString(16).padStart(2, "0");
        })
        .join("");
}

/**
 * @param {D1Database} db
 * @param {string} articleId
 * @param {string | null} hash
 */
async function reactionState(db, articleId, hash) {
    const { results } = await db.prepare(
        "SELECT reaction, COUNT(*) AS total FROM reactions WHERE article_id = ? GROUP BY reaction"
    ).bind(articleId).all();

    /** @type {Record<string, number>} */
    const counts = {};
    for (const reaction of REACTIONS) {
        counts[reaction] = 0;
    }
    for (const row of results) {
        if (typeof row.reaction === "string" && row.reaction in counts) {
            counts[row.reaction] = Number(row.total) || 0;
        }
    }

    let current = null;
    if (hash) {
        const row = await db.prepare(
            "SELECT reaction FROM reactions WHERE article_id = ? AND voter_hash = ?"
        ).bind(articleId, hash).first();
        current = row ? String(row.reaction) : null;
    }

    return { articleId, counts, current };
}

/**
 * @typedef {{
 *   jsonResponse: (payload: unknown, status: number, origin?: string, extra?: Record<string, string>) => Response;
 *   apiError: (status: number, code: string, message: string, origin?: string, extra?: Record<string, string>) => Response;
 *   readJsonBody: (request: Request, max: number) => Promise<{ ok: true; value: unknown } | { ok: false; status: number; message: string }>;
 *   applyRateLimit: (binding: RateLimit | undefined, key: string, origin: string) => Promise<Response | null>;
 * }} Helpers
 */

/**
 * @param {Request} request
 * @param {Env} env
 * @param {string} origin
 * @param {Helpers} helpers
 */
export async function handleReactions(request, env, origin, helpers) {
    const { jsonResponse, apiError, readJsonBody, applyRateLimit } = helpers;

    if (request.method !== "GET" && request.method !== "PUT") {
        return apiError(405, "method_not_allowed", "Use GET or PUT for reactions.", origin, { Allow: "GET, PUT, OPTIONS" });
    }

    const db = env.EDITORIAL_DB;
    const secret = String(env.REACTION_HASH_SECRET || "").trim();
    const siteURL = String(env.SITE_URL || "").trim();

    if (!db || secret.length < 32 || !siteURL) {
        return apiError(503, "reactions_unconfigured", "Reactions are not available yet.", origin);
    }

    const articleId = new URL(request.url).searchParams.get("article") || "";

    if (!SLUG.test(articleId) || articleId.length > 80) {
        return apiError(400, "invalid_article", "Unknown story.", origin);
    }

    const ids = await publishedIds(siteURL);

    if (!ids) {
        return apiError(503, "reactions_unavailable", "Reactions are temporarily unavailable.", origin);
    }
    if (!ids.has(articleId)) {
        return apiError(404, "unknown_article", "Unknown story.", origin);
    }

    const voter = request.headers.get("X-Reaction-Voter") || "";
    const validVoter = VOTER.test(voter);

    if (request.method === "GET") {
        const hash = validVoter ? await voterHash(secret, voter) : null;
        return jsonResponse(await reactionState(db, articleId, hash), 200, origin);
    }

    // PUT
    const limited = await applyRateLimit(
        env.REACTION_LIMITER,
        request.headers.get("CF-Connecting-IP") || "unknown",
        origin
    );
    if (limited) {
        return limited;
    }

    if (!validVoter) {
        return apiError(400, "invalid_voter", "Your browser did not send a valid reaction token.", origin);
    }

    const body = await readJsonBody(request, 1024);
    if (!body.ok) {
        return apiError(body.status, "invalid_request", body.message, origin);
    }

    const value = /** @type {Record<string, unknown>} */ (body.value && typeof body.value === "object" ? body.value : {});
    const keys = Object.keys(value);
    const reaction = value.reaction;

    if (
        keys.some(function (key) {
            return key !== "reaction" && key !== "articleId";
        }) ||
        (value.articleId !== undefined && value.articleId !== articleId) ||
        !(reaction === null || (typeof reaction === "string" && /** @type {readonly string[]} */ (REACTIONS).includes(reaction)))
    ) {
        return apiError(400, "invalid_reaction", "Choose one of the available reactions.", origin);
    }

    const hash = await voterHash(secret, voter);
    const now = new Date().toISOString();

    if (reaction === null) {
        await db.prepare("DELETE FROM reactions WHERE article_id = ? AND voter_hash = ?").bind(articleId, hash).run();
    } else {
        await db.prepare(
            `INSERT INTO reactions (article_id, voter_hash, reaction, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (article_id, voter_hash)
             DO UPDATE SET reaction = excluded.reaction, updated_at = excluded.updated_at`
        ).bind(articleId, hash, reaction, now, now).run();
    }

    return jsonResponse(await reactionState(db, articleId, hash), 200, origin);
}
