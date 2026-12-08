const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// ==========================================================
// Validates data/articles.js before a build or deploy.
//   node validate-articles.js            errors fail; warnings are listed
//   node validate-articles.js --strict   warnings fail too
//
// Errors block publication. Warnings are editorial-quality signals to review
// (thin articles, unverified image rights, overlapping sources); they do not
// fact-check anything.
// ==========================================================

const ROOT = __dirname;
const strict = process.argv.includes("--strict");

// Stories dated after this day must carry an editorial approval record
// (added automatically by the editorial desk export / scripts/import-approved.js).
const APPROVAL_RECORD_REQUIRED_AFTER = "2026-12-04";

// Stories dated after this day must carry at least one verified, attributed
// publisher video (or an editor-approved editorial.videoException).
const VIDEO_REQUIRED_AFTER = "2026-12-04";

const context = { console: { log() {} } };
vm.createContext(context);
vm.runInContext(
    [
        fs.readFileSync(path.join(ROOT, "data", "categories.js"), "utf8"),
        fs.readFileSync(path.join(ROOT, "data", "articles.js"), "utf8"),
        "globalThis.validation = { articles, categoryTaxonomy };"
    ].join("\n"),
    context,
    { filename: "data/articles.js" }
);

const { articles, categoryTaxonomy } = context.validation;
const categories = new Set(categoryTaxonomy.map(function (category) {
    return category.slug;
}));

const IMAGE_RIGHTS = new Set(["owned", "licensed", "press-use", "public-domain", "creative-commons", "stock-licence", "unverified"]);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const errors = [];
const warnings = [];
const articleIds = new Set();
const headlines = new Set();
const paragraphs = new Set();
const sourceOwners = new Map();

const videoSummary = { verified: 0, unverified: 0, missing: 0, exceptions: 0, preRule: 0, publishers: new Set() };

/**
 * Splits a video block's problems into "invalid" (malformed: always an
 * error) and "unverified" (no recorded oEmbed check by the editorial
 * Worker: an error for stories under the video rule).
 */
function videoBlockProblems(block) {
    const invalid = [];
    const unverified = [];
    const id = String(block.id || "");

    if (block.provider !== "youtube" || !YOUTUBE_ID.test(id)) {
        invalid.push('provider must be "youtube" with an 11-character video ID');
    }
    if (!block.title || !block.publisher) {
        invalid.push("title and publisher are required");
    }
    if (block.channelUrl !== undefined && !isHttps(block.channelUrl)) {
        invalid.push("channelUrl must use HTTPS");
    }
    if (block.url !== undefined && youtubeIdFromURL(block.url) !== id) {
        invalid.push("url must be the YouTube watch URL for the same video ID");
    }

    if (block.url === undefined) {
        unverified.push("source url is missing");
    }
    if (!String(block.attribution || "").trim()) {
        unverified.push("attribution is missing");
    }
    const check = block.verification;
    if (!check || check.status !== "verified") {
        unverified.push('verification status is not "verified" (run the editorial desk video check)');
    } else {
        if (check.embeddable !== true) {
            unverified.push("embedding is not confirmed as enabled");
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(check.checkedAt || ""))) {
            unverified.push("verification.checkedAt must be YYYY-MM-DD");
        }
    }

    return { invalid, unverified };
}

function youtubeIdFromURL(value) {
    try {
        const url = new URL(String(value));
        if (url.protocol !== "https:") {
            return null;
        }
        if (url.hostname === "youtu.be") {
            return url.pathname.slice(1);
        }
        if (["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname) && url.pathname === "/watch") {
            return url.searchParams.get("v");
        }
    } catch {
        // fall through
    }
    return null;
}

function isHttps(value) {
    try {
        return new URL(String(value || "")).protocol === "https:";
    } catch {
        return false;
    }
}

if (!Array.isArray(articles)) {
    throw new Error("data/articles.js must define an articles array.");
}

for (const article of articles) {

    const label =
        article && article.id ? article.id : "(missing id)";

    if (!article || typeof article !== "object") {
        errors.push(`${label}: article record must be an object.`);
        continue;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.id || "")) {
        errors.push(`${label}: id must be a lowercase URL-safe slug.`);
    }

    if (articleIds.has(article.id)) {
        errors.push(`${label}: duplicate article id.`);
    }
    articleIds.add(article.id);

    if (!article.title || !article.description) {
        errors.push(`${label}: title and SEO description are required.`);
    }

    if (
        article.description &&
        (article.description.length < 50 || article.description.length > 160)
    ) {
        errors.push(`${label}: SEO description should be 50-160 characters.`);
    }

    const normalizedHeadline =
        String(article.title || "").trim().toLowerCase();

    if (headlines.has(normalizedHeadline)) {
        errors.push(`${label}: duplicate headline.`);
    }
    headlines.add(normalizedHeadline);

    if (!categories.has(article.category)) {
        errors.push(`${label}: unknown category "${article.category}".`);
    }

    if (!article.categoryName) {
        errors.push(`${label}: categoryName is required (used by search).`);
    }

    if (article.topics !== undefined) {
        if (!Array.isArray(article.topics) || article.topics.some(function (topic) {
            return !categories.has(topic);
        })) {
            errors.push(`${label}: topics must be an array of category slugs from data/categories.js.`);
        }
    }

    for (const field of ["date", "updated"]) {
        if (field === "updated" && article.updated === undefined) {
            continue;
        }
        const value = article[field];
        const parsedDate = new Date(`${value}T00:00:00Z`);

        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(value || "") ||
            Number.isNaN(parsedDate.getTime()) ||
            parsedDate.toISOString().slice(0, 10) !== value
        ) {
            errors.push(`${label}: ${field} must use YYYY-MM-DD.`);
        }
    }

    if (article.updated && article.updated < article.date) {
        errors.push(`${label}: updated date is before the publication date.`);
    }

    // Human approval record for new stories.
    if (String(article.date) > APPROVAL_RECORD_REQUIRED_AFTER) {
        const record = article.editorial;
        if (!record || record.status !== "published" || !record.approvedBy || !record.approvedAt) {
            errors.push(`${label}: stories published after ${APPROVAL_RECORD_REQUIRED_AFTER} need an "editorial" approval record (status "published", approvedBy, approvedAt). Publish through the editorial desk or scripts/import-approved.js; never add unapproved drafts.`);
        }
    }

    if (
        !article.image ||
        (!/^https:\/\//i.test(article.image) && !/^\/assets\//.test(article.image))
    ) {
        errors.push(`${label}: featured image must use HTTPS or a root-relative /assets path.`);
    }

    if (!article.imageCredit || !article.imageCredit.text) {
        errors.push(`${label}: imageCredit.text is required.`);
    } else {
        const rights = article.imageCredit.rights;
        if (rights !== undefined && !IMAGE_RIGHTS.has(rights)) {
            errors.push(`${label}: imageCredit.rights must be one of ${[...IMAGE_RIGHTS].join(", ")}.`);
        } else if (rights === undefined || rights === "unverified") {
            warnings.push(`${label}: image usage rights are unverified (${article.imageCredit.text}). Confirm permission or replace the image.`);
        }
        // Creative Commons licences require the licence to be named and linked.
        if (rights === "creative-commons" && (!article.imageCredit.licence || !isHttps(article.imageCredit.licenceUrl))) {
            errors.push(`${label}: Creative Commons images need imageCredit.licence and an HTTPS imageCredit.licenceUrl.`);
        }
    }

    if (/^\/assets\//.test(article.image || "") && !fs.existsSync(path.join(ROOT, article.image))) {
        errors.push(`${label}: featured image ${article.image} does not exist.`);
    }

    if (!article.imageAlt || String(article.imageAlt).trim() === String(article.title).trim()) {
        warnings.push(`${label}: add imageAlt describing what the photo shows (not the headline).`);
    }

    if (!Array.isArray(article.content)) {
        errors.push(`${label}: content must be an array.`);
        continue;
    }

    const sourceBlocks =
        article.content.filter(function (block) {
            return block.type === "source";
        });

    if (sourceBlocks.length === 0) {
        errors.push(`${label}: add at least one source reference.`);
    }

    for (const source of sourceBlocks) {
        if (!source.text || !/^https:\/\//i.test(source.url || "")) {
            errors.push(`${label}: each source needs a label and HTTPS URL.`);
            continue;
        }
        const key = source.url.replace(/[#?].*$/, "").replace(/\/$/, "");
        if (!sourceOwners.has(key)) {
            sourceOwners.set(key, new Set());
        }
        sourceOwners.get(key).add(article.id);
    }

    let words = 0;
    const videoRuleApplies = String(article.date) > VIDEO_REQUIRED_AFTER;
    const articleVideos = [];

    for (const block of article.content) {
        switch (block.type) {
            case "paragraph":
            case "heading":
            case "subheading":
            case "note":
                if (!block.text || typeof block.text !== "string") {
                    errors.push(`${label}: ${block.type} blocks need text.`);
                }
                break;
            case "quote":
                if (!block.text || !block.attribution) {
                    errors.push(`${label}: quotes need text and an attribution.`);
                }
                if (block.url !== undefined && !isHttps(block.url)) {
                    errors.push(`${label}: quote source URLs must use HTTPS.`);
                }
                break;
            case "list":
                if (!Array.isArray(block.items) || block.items.length === 0) {
                    errors.push(`${label}: list blocks need items.`);
                }
                break;
            case "video": {
                const { invalid, unverified } = videoBlockProblems(block);
                const name = `"${block.title || block.id || "(untitled)"}"`;
                if (invalid.length > 0) {
                    errors.push(`${label}: invalid video ${name}: ${invalid.join("; ")}.`);
                }
                if (unverified.length > 0) {
                    // New stories must carry a verified video; older stories
                    // that predate the rule get a warning instead.
                    (videoRuleApplies ? errors : warnings)
                        .push(`${label}: unverified video ${name}: ${unverified.join("; ")}.`);
                }
                const ok = invalid.length === 0 && unverified.length === 0;
                articleVideos.push({ ok, publisher: (block.verification && block.verification.channel) || block.publisher });
                break;
            }
            case "source":
                break;
            default:
                errors.push(`${label}: unknown content block type "${block.type}".`);
        }

        if (block.type !== "paragraph" || !block.text) {
            continue;
        }

        words += block.text.trim().split(/\s+/).length;

        const normalizedParagraph =
            block.text.trim().toLowerCase().replace(/\s+/g, " ");

        if (paragraphs.has(normalizedParagraph)) {
            errors.push(`${label}: duplicate paragraph content detected.`);
        }
        paragraphs.add(normalizedParagraph);

    }

    if (words < 350) {
        warnings.push(`${label}: thin article (${words} words of body copy). Expand it with verified context or consolidate it.`);
    }

    // Mandatory video rule: every story dated after VIDEO_REQUIRED_AFTER
    // carries at least one verified publisher video, unless the editor
    // granted a recorded exception.
    const exception = article.editorial && article.editorial.videoException;
    const hasException = Boolean(exception && exception.approvedBy && exception.approvedAt && String(exception.note || "").trim());
    if (exception && !hasException) {
        errors.push(`${label}: editorial.videoException needs approvedBy, approvedAt and a note.`);
    }
    for (const video of articleVideos) {
        if (video.ok && video.publisher) {
            videoSummary.publishers.add(video.publisher);
        }
    }
    if (!videoRuleApplies) {
        videoSummary.preRule += 1;
    } else if (hasException && articleVideos.length === 0) {
        videoSummary.exceptions += 1;
    } else if (articleVideos.length === 0) {
        videoSummary.missing += 1;
        errors.push(`${label}: missing video (Video Required). Stories dated after ${VIDEO_REQUIRED_AFTER} need at least one verified YouTube video from the original publisher, or an editor-approved editorial.videoException.`);
    } else if (articleVideos.some(function (video) { return video.ok; })) {
        videoSummary.verified += 1;
    } else {
        videoSummary.unverified += 1;
    }

}

for (const [url, owners] of sourceOwners) {
    if (owners.size > 1) {
        warnings.push(`overlapping coverage: ${[...owners].join(" and ")} cite the same source (${url}); check they are not duplicates.`);
    }
}

if (errors.length > 0) {
    console.error(`Article validation failed with ${errors.length} issue(s):`);
    errors.forEach(function (error) {
        console.error(`- ${error}`);
    });
    process.exitCode = 1;
} else {
    console.log(`Validated ${articles.length} articles: required metadata, categories, approval records and source links are present.`);
}

console.log(
    `\nVideo requirement (stories after ${VIDEO_REQUIRED_AFTER}): ` +
    `${videoSummary.verified} with a verified video, ` +
    `${videoSummary.unverified} unverified/invalid, ` +
    `${videoSummary.missing} missing (Video Required), ` +
    `${videoSummary.exceptions} approved exception(s); ` +
    `${videoSummary.preRule} older stories predate the rule. ` +
    `Publishers: ${videoSummary.publishers.size ? [...videoSummary.publishers].join(", ") : "none"}.`
);

if (warnings.length > 0) {
    console.warn(`\n${warnings.length} editorial warning(s):`);
    warnings.forEach(function (warning) {
        console.warn(`- ${warning}`);
    });
    if (strict) {
        process.exitCode = 1;
    }
}

// ==========================================================
// The Mantech Media Library (data/library.json)
// ==========================================================
// Published publications need an approval record, their files under
// assets/library/<slug>/, and (when free) a valid PDF. Paid publications
// must not include the full PDF. See scripts/library-core.js.
{
    const libraryCore = require("./scripts/library-core.js");
    const libraryResult = libraryCore.validateCatalogue(libraryCore.loadCatalogue(ROOT), { root: ROOT });
    if (libraryResult.errors.length > 0) {
        console.error(`\nLibrary validation failed with ${libraryResult.errors.length} issue(s):`);
        libraryResult.errors.forEach(function (error) {
            console.error(`- ${error}`);
        });
        process.exitCode = 1;
    } else {
        const count = libraryCore.loadCatalogue(ROOT).publications.length;
        console.log(`\nValidated the Library: ${count} published ${count === 1 ? "publication" : "publications"}.`);
    }
    if (libraryResult.warnings.length > 0) {
        console.warn(`${libraryResult.warnings.length} Library warning(s):`);
        libraryResult.warnings.forEach(function (warning) {
            console.warn(`- ${warning}`);
        });
        if (strict) {
            process.exitCode = 1;
        }
    }
}
