// ==========================================================
// DRAFT-IMPORT.JS — turns prepared drafts (_editorial/drafts/*.json) into
// unapproved stories in the editorial desk.
// ==========================================================
// Shared by the editorial desk (pages/editor.html, "Import drafts") and the
// command-line tool (scripts/import-drafts.mjs).
//
// What it will and will not do:
//   - Every story is created through the normal authenticated API
//     (POST /api/editorial/articles) with status "draft". Nothing is
//     submitted, approved or published.
//   - It never sends approval fields (approvedBy, approvedAt) or a video
//     "verification" stamp. The API refuses those anyway; this module also
//     refuses to import a draft file that contains them.
//   - Idempotent: a story whose ID already exists in the desk is reported
//     as "already in the desk" and left untouched. Running the import twice
//     never creates duplicates or overwrites an editor's changes.
//   - A draft that is not complete enough for review (no video, no source,
//     unverified image rights, too short, ...) is reported as "blocked" and
//     is not imported. Nothing is skipped silently: every draft gets a result.
// ==========================================================

(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) {
        module.exports = api;
    } else {
        root.MantechDraftImport = api;
    }
})(typeof self !== "undefined" ? self : this, function () {

    "use strict";

    const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
    const MIN_WORDS = 250;
    const ADVISED_WORDS = 300;
    const FORBIDDEN_KEYS = ["approvedBy", "approvedAt", "approvedRevision", "publishedBy", "publishedAt", "verification", "videoCheck", "videoException"];

    function words(text) {
        return String(text || "").split(/\s+/).filter(Boolean).length;
    }

    function bodyWords(content) {
        return (content || []).reduce(function (total, block) {
            if (block.type === "paragraph" || block.type === "note") {
                return total + words(block.text);
            }
            if (block.type === "list") {
                return total + (block.items || []).reduce(function (sum, item) {
                    return sum + words(item);
                }, 0);
            }
            return total;
        }, 0);
    }

    /** Paths (like "article.content[3].verification") of keys only a server or human may set. */
    function forbiddenKeys(value, path, found) {
        if (Array.isArray(value)) {
            value.forEach(function (item, index) {
                forbiddenKeys(item, `${path}[${index}]`, found);
            });
        } else if (value && typeof value === "object") {
            Object.keys(value).forEach(function (key) {
                const here = path ? `${path}.${key}` : key;
                if (FORBIDDEN_KEYS.includes(key) && value[key] !== null && value[key] !== undefined) {
                    found.push(here);
                }
                forbiddenKeys(value[key], here, found);
            });
        }
        return found;
    }

    function line(label, value) {
        return value === undefined || value === null || value === "" ? "" : `${label}: ${Array.isArray(value) ? value.join("; ") : value}`;
    }

    /** The research record that travels with the story into the desk. */
    function composeResearchNotes(draft, fileName) {
        const article = draft.article || {};
        const video = draft.video || {};
        const parts = [
            `Imported from _editorial/drafts/${fileName || `${article.id}.json`} (prepared ${draft.preparedOn || "date not recorded"}; ${draft.preparedBy || "preparer not recorded"}).`,
            "Status on import: Draft. Not reviewed, approved or published. The video check must be run in the desk for this revision.",
            "",
            "RESEARCH NOTES",
            article.researchNotes || "(none recorded)",
            "",
            "SOURCES",
            ...(draft.sources || []).map(function (source) {
                return `- ${source.title} <${source.url}>`;
            }),
            "",
            "VIDEO RESEARCH",
            ...(video.videos || []).map(function (entry) {
                return [
                    `- ${entry.title} | ${entry.publisher} | ${entry.url}`,
                    `  ${line("Relevance", entry.relevance)}`,
                    `  ${line("Checked", entry.dateChecked)} ${line("Uploaded", entry.uploaded)} ${line("Length", entry.length)}`.trimEnd()
                ].join("\n");
            }),
            line("Searches", video.searches),
            line("Rejected candidates", video.rejectedCandidates),
            line("Concerns", video.concerns),
            line("Editor must check", video.editorMustCheck),
            "",
            "IMAGE",
            line("Credit", article.image && article.image.creditText),
            line("Licence page", article.image && article.image.creditUrl),
            line("Rights", article.image && article.image.rights)
        ];
        return parts.filter(function (part, index, all) {
            return part !== "" || (index > 0 && all[index - 1] !== "");
        }).join("\n").slice(0, 20000);
    }

    /** The exact body sent to POST /api/editorial/articles. */
    function toCreatePayload(draft, fileName) {
        const article = draft.article || {};
        return {
            id: article.id,
            status: "draft",
            title: article.title,
            description: article.description,
            category: article.category,
            topics: article.topics || [],
            content: article.content || [],
            image: {
                url: article.image ? article.image.url : "",
                alt: article.image ? article.image.alt : "",
                creditText: article.image ? article.image.creditText : "",
                creditUrl: article.image ? article.image.creditUrl : "",
                rights: article.image ? article.image.rights : "unverified"
            },
            researchNotes: composeResearchNotes(draft, fileName),
            aiAssisted: article.aiAssisted !== false
        };
    }

    /**
     * Why a draft is not ready for editorial review. An empty "problems" list
     * means it may be imported. "warnings" are shown but do not block.
     * @param {object} draft parsed draft file
     * @param {{ categories?: string[], imageExists?: (url: string) => boolean }} [options]
     */
    function checkDraft(draft, options) {
        const settings = options || {};
        const problems = [];
        const warnings = [];
        const article = (draft && draft.article) || {};
        const content = Array.isArray(article.content) ? article.content : [];
        const videos = content.filter(function (block) { return block.type === "video"; });
        const sources = content.filter(function (block) { return block.type === "source"; });
        const paragraphs = content.filter(function (block) { return block.type === "paragraph"; });
        const image = article.image || {};
        const total = bodyWords(content);
        const paragraphWords = paragraphs.reduce(function (sum, block) { return sum + words(block.text); }, 0);

        if (!draft || typeof draft !== "object") {
            return { problems: ["The file is not a draft object."], warnings, words: 0 };
        }
        if (draft.status !== "awaiting_approval") {
            problems.push(`Draft status is "${draft.status}", expected "awaiting_approval" (finished and waiting for the editor).`);
        }
        if (draft.videoRequired === true || /video required/i.test(String(draft.video && draft.video.status))) {
            problems.push("Marked Video Required: no suitable video was found.");
        }
        forbiddenKeys(draft, "", []).forEach(function (key) {
            problems.push(`Contains ${key}. Approval and verification are recorded only by the editorial desk; remove it.`);
        });
        if (!SLUG.test(String(article.id || "")) || String(article.id).length < 3 || String(article.id).length > 80) {
            problems.push("Missing or invalid story ID (a lowercase URL slug).");
        }
        if (String(article.title || "").length < 10 || String(article.title || "").length > 140) {
            problems.push("Headline must be 10–140 characters.");
        }
        if (String(article.description || "").length < 50 || String(article.description || "").length > 160) {
            problems.push("Summary must be 50–160 characters.");
        }
        if (settings.categories && !settings.categories.includes(article.category)) {
            problems.push(`Unknown category "${article.category}".`);
        }
        if (paragraphs.length < 3) {
            problems.push("Needs at least three body paragraphs.");
        }
        if (paragraphWords < MIN_WORDS) {
            problems.push(`Body is ${paragraphWords} words in paragraphs; the desk requires at least ${MIN_WORDS}.`);
        } else if (total < ADVISED_WORDS) {
            warnings.push(`Short: ${total} words (news guideline 300–500).`);
        }
        if (sources.length === 0) {
            problems.push("No source listed.");
        }
        if (videos.length === 0) {
            problems.push("Video Required: no video block.");
        }
        videos.forEach(function (video) {
            if (!YOUTUBE_ID.test(String(video.id || ""))) {
                problems.push(`Video "${video.title || "?"}" has no valid 11-character YouTube ID.`);
            }
            if (!video.title || !video.publisher) {
                problems.push(`Video ${video.id || "?"} needs its exact YouTube title and publisher.`);
            }
            if (String(video.relevance || "").trim().length < 20) {
                problems.push(`Video ${video.id || "?"} needs a relevance note (at least 20 characters).`);
            }
            if (video.url && !String(video.url).includes(String(video.id))) {
                problems.push(`Video ${video.id} URL points at a different video.`);
            }
        });
        if (!image.url) {
            problems.push("No image.");
        } else {
            if (!image.alt) { problems.push("Image has no alt text."); }
            if (!image.creditText) { problems.push("Image has no credit."); }
            if (!image.rights || image.rights === "unverified") {
                problems.push("Image rights are unverified.");
            }
            if (settings.imageExists && /^\/assets\//.test(image.url) && !settings.imageExists(image.url)) {
                problems.push(`Image file ${image.url} does not exist in the site.`);
            }
        }
        return { problems, warnings, words: total };
    }

    /**
     * Decide what happens to each draft, without sending anything.
     * @param {{ fileName: string, draft: object }[]} entries
     * @param {Set<string>|string[]} existingIds IDs already in the desk
     * @param {object} [options] passed to checkDraft
     */
    function planImport(entries, existingIds, options) {
        const existing = new Set(existingIds || []);
        const seen = new Set();
        return entries.map(function (entry) {
            const id = entry.draft && entry.draft.article ? entry.draft.article.id : undefined;
            const check = entry.parseError
                ? { problems: [`Could not read the file: ${entry.parseError}`], warnings: [], words: 0 }
                : checkDraft(entry.draft, options);
            let action = "create";
            if (check.problems.length) {
                action = "blocked";
            } else if (seen.has(id)) {
                action = "blocked";
                check.problems.push(`Duplicate story ID "${id}" in this batch.`);
            } else if (existing.has(id)) {
                action = "exists";
            }
            if (id) { seen.add(id); }
            return { fileName: entry.fileName, id, title: entry.draft && entry.draft.article ? entry.draft.article.title : "", action, ...check };
        });
    }

    /**
     * Carry out a plan. "create" is called once per new story with the API
     * payload and must resolve to { status, body }. A 409 (already exists)
     * counts as "exists", not as a failure, so re-runs are safe.
     * Stops on an authentication error rather than failing every remaining story.
     */
    async function runImport(entries, plan, create, onProgress) {
        const byFile = new Map(entries.map(function (entry) { return [entry.fileName, entry]; }));
        const results = [];
        let stopped = null;
        for (const item of plan) {
            if (item.action !== "create") {
                results.push({ ...item, result: item.action === "exists" ? "already in the desk (left unchanged)" : "not imported (blocked)" });
                continue;
            }
            if (stopped) {
                results.push({ ...item, action: "failed", result: `not attempted: ${stopped}` });
                continue;
            }
            const entry = byFile.get(item.fileName);
            let outcome;
            try {
                const response = await create(toCreatePayload(entry.draft, entry.fileName));
                if (response.status === 201) {
                    const status = response.body && response.body.article ? response.body.article.status : "?";
                    outcome = status === "draft"
                        ? { action: "created", result: "imported as Draft" }
                        : { action: "failed", result: `created with unexpected status "${status}"` };
                } else if (response.status === 409) {
                    outcome = { action: "exists", result: "already in the desk (left unchanged)" };
                } else {
                    const message = response.body && response.body.error ? response.body.error.message : `HTTP ${response.status}`;
                    outcome = { action: "failed", result: message };
                    if (response.status === 401 || response.status === 403 || response.status === 503) {
                        stopped = `stopped after "${message}" (HTTP ${response.status})`;
                    }
                }
            } catch (error) {
                outcome = { action: "failed", result: `network error: ${error.message}` };
            }
            results.push({ ...item, ...outcome });
            if (onProgress) { onProgress(results[results.length - 1]); }
        }
        return results;
    }

    function summarise(results) {
        const count = function (action) {
            return results.filter(function (item) { return item.action === action; }).length;
        };
        return {
            total: results.length,
            created: count("created"),
            planned: count("create"),
            exists: count("exists"),
            blocked: count("blocked"),
            failed: count("failed")
        };
    }

    return { checkDraft, planImport, runImport, toCreatePayload, composeResearchNotes, summarise, bodyWords };
});
