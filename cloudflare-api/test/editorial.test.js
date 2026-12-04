import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import worker, { rolesFor } from "../src/index.js";
import {
    createArticle,
    createArticleSchema,
    exportPublishedRecord,
    getArticle,
    listEvents,
    transitionArticle,
    updateArticle
} from "../src/editorial.js";
import { categories, categoryNames } from "../src/schemas.js";
import { createTestD1 } from "./d1-shim.js";

const require = createRequire(import.meta.url);
const NOW = "2026-12-04T10:00:00.000Z";
const editor = { userId: "user_editor", roles: new Set(["editor"]) };
const approver = { userId: "user_approver", roles: new Set(["editor", "approver"]) };

// A YouTube video as an editor records it, and a stub of YouTube oEmbed that
// knows it. Tests never call the real YouTube.
const VIDEO = {
    type: "video", provider: "youtube", id: "AbCdEfGhIjK",
    title: "Official match highlights", publisher: "Premier League",
    relevance: "Official highlights of the match this report covers."
};
const YOUTUBE = {
    AbCdEfGhIjK: { ok: true, authorName: "Premier League", authorUrl: "https://www.youtube.com/@premierleague", title: "Official match highlights" }
};
const yt = { lookupVideo: async (id) => YOUTUBE[id] || { ok: false, reason: "not_found" } };

const paragraph = (n) => ({
    type: "paragraph",
    text: `Paragraph ${n}. ` + "This sentence adds verified context for readers. ".repeat(12)
});

function readyArticle(overrides = {}) {
    return createArticleSchema.parse({
        id: "test-story",
        title: "A sufficiently long test headline",
        description: "A summary that is long enough to satisfy the fifty character minimum rule.",
        category: "premier-league",
        content: [paragraph(1), VIDEO, { type: "heading", text: "Context" }, paragraph(2), paragraph(3),
            { type: "source", text: "Premier League: official result", url: "https://www.premierleague.com/" }],
        image: {
            url: "https://example.com/photo.jpg",
            alt: "Players at a stadium",
            creditText: "Example Agency",
            creditUrl: "https://example.com/licence",
            rights: "licensed"
        },
        ...overrides
    });
}

async function setup(overrides) {
    const db = createTestD1();
    const created = await createArticle(db, readyArticle(overrides), editor.userId, NOW);
    assert.equal(created.ok, true);
    return db;
}

test("worker categories match the website taxonomy", function () {
    const { categoryTaxonomy } = require("../../data/categories.js");
    assert.deepEqual([...categories], categoryTaxonomy.map((category) => category.slug));
});

test("roles: approvers are editors, editors are not approvers", function () {
    const env = { EDITOR_USER_IDS: "user_editor", APPROVER_USER_IDS: "user_approver" };
    assert.deepEqual([...rolesFor(env, "user_editor")], ["editor"]);
    assert.deepEqual([...rolesFor(env, "user_approver")].sort(), ["approver", "editor"]);
    assert.equal(rolesFor(env, "user_unknown").size, 0);
});

test("an editor cannot approve or publish, even with a valid revision", async function () {
    const db = await setup();
    assert.equal((await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt)).ok, true);

    const approve = await transitionArticle(db, "test-story", { action: "approve", revision: 1, note: "" }, editor, NOW, yt);
    assert.equal(approve.ok, false);
    assert.equal(approve.status, 403);

    const publish = await transitionArticle(db, "test-story", { action: "publish", revision: 1, note: "" }, editor, NOW, yt);
    assert.equal(publish.status, 403);
    assert.equal((await getArticle(db, "test-story")).status, "awaiting_approval");
});

test("a draft cannot skip review: publish from draft is refused", async function () {
    const db = await setup();
    const result = await transitionArticle(db, "test-story", { action: "publish", revision: 1, note: "" }, approver, NOW, yt);
    assert.equal(result.status, 409);
    assert.equal(result.code, "invalid_transition");
});

test("full workflow: submit, request changes, revise, approve, publish", async function () {
    const db = await setup();

    await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);

    const missingNote = await transitionArticle(db, "test-story", { action: "request_changes", revision: 1, note: "" }, approver, NOW, yt);
    assert.equal(missingNote.code, "note_required");

    const changes = await transitionArticle(db, "test-story", { action: "request_changes", revision: 1, note: "Verify the score." }, approver, NOW, yt);
    assert.equal(changes.article.status, "changes_requested");

    const edited = await updateArticle(db, "test-story", { revision: 1, title: "A corrected and verified test headline" }, editor.userId, NOW);
    assert.equal(edited.ok, true);
    assert.equal(edited.article.revision, 2);

    await transitionArticle(db, "test-story", { action: "submit", revision: 2, note: "" }, editor, NOW, yt);

    const stale = await transitionArticle(db, "test-story", { action: "approve", revision: 1, note: "" }, approver, NOW, yt);
    assert.equal(stale.code, "revision_conflict");

    const approved = await transitionArticle(db, "test-story", { action: "approve", revision: 2, note: "" }, approver, NOW, yt);
    assert.equal(approved.article.status, "approved");
    assert.equal(approved.article.approvedRevision, 2);
    assert.equal(approved.article.approvedBy, "user_approver");

    const published = await transitionArticle(db, "test-story", { action: "publish", revision: 2, note: "" }, approver, NOW, yt);
    assert.equal(published.article.status, "published");

    const record = exportPublishedRecord(published.article, categoryNames);
    assert.equal(record.editorial.approvedBy, "user_approver");
    assert.equal(record.categoryName, "Premier League");
    assert.equal(record.date, "2026-12-04");

    const actions = (await listEvents(db, "test-story")).map((event) => event.action);
    assert.deepEqual(actions, ["create", "submit", "request_changes", "edit", "submit", "approve", "publish"]);
});

test("editing an approved story withdraws the approval", async function () {
    const db = await setup();
    await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);
    await transitionArticle(db, "test-story", { action: "approve", revision: 1, note: "" }, approver, NOW, yt);

    const edited = await updateArticle(db, "test-story", { revision: 1, description: "A different summary that is still more than fifty characters long." }, editor.userId, NOW);
    assert.equal(edited.article.status, "draft");
    assert.equal(edited.article.approvedRevision, null);

    const publish = await transitionArticle(db, "test-story", { action: "publish", revision: 2, note: "" }, approver, NOW, yt);
    assert.equal(publish.code, "invalid_transition");
});

test("published stories are locked against edits", async function () {
    const db = await setup();
    await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);
    await transitionArticle(db, "test-story", { action: "approve", revision: 1, note: "" }, approver, NOW, yt);
    await transitionArticle(db, "test-story", { action: "publish", revision: 1, note: "" }, approver, NOW, yt);

    const edit = await updateArticle(db, "test-story", { revision: 1, title: "Overwriting a published story" }, approver.userId, NOW);
    assert.equal(edit.code, "article_locked");
    const reject = await transitionArticle(db, "test-story", { action: "reject", revision: 1, note: "no" }, approver, NOW, yt);
    assert.equal(reject.code, "invalid_transition");
});

test("approval is refused while image rights are unverified or the story is thin", async function () {
    const db = await setup({
        content: [paragraph(1), { type: "source", text: "A source", url: "https://example.com/" }],
        image: { url: "https://example.com/p.jpg", alt: "Alt", creditText: "Someone", creditUrl: "", rights: "unverified" }
    });

    const submit = await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);
    assert.equal(submit.code, "not_ready");
    assert.ok(submit.problems.some((problem) => problem.includes("three body paragraphs")));

    await updateArticle(db, "test-story", { revision: 1, content: readyArticle().content }, editor.userId, NOW);
    await transitionArticle(db, "test-story", { action: "submit", revision: 2, note: "" }, editor, NOW, yt);
    const approve = await transitionArticle(db, "test-story", { action: "approve", revision: 2, note: "" }, approver, NOW, yt);
    assert.equal(approve.code, "not_ready");
    assert.ok(approve.problems.some((problem) => problem.includes("Image rights")));
});

test("unsafe content is rejected by the schema", function () {
    const iframe = createArticleSchema.safeParse({
        id: "x-story", category: "news",
        content: [{ type: "video", provider: "youtube", id: "\"><script>", title: "Bad", publisher: "X" }]
    });
    assert.equal(iframe.success, false);

    const html = createArticleSchema.safeParse({
        id: "x-story", category: "news",
        content: [{ type: "embed", html: "<iframe src=https://evil.example>" }]
    });
    assert.equal(html.success, false);

    const http = createArticleSchema.safeParse({
        id: "x-story", category: "news",
        content: [{ type: "source", text: "Insecure", url: "http://example.com/" }]
    });
    assert.equal(http.success, false);
});

test("editorial API requires a signed-in allowlisted user", async function () {
    const origin = "https://www.mant3chmedia.co.za";
    const env = {
        SITE_ORIGINS: origin,
        CLERK_SECRET_KEY: "sk_test_placeholder",
        APPROVER_USER_IDS: "user_approver",
        EDITORIAL_DB: createTestD1()
    };

    for (const [method, path] of [
        ["GET", "/api/editorial/articles"],
        ["POST", "/api/editorial/articles/test-story/transition"],
        ["GET", "/api/editorial/articles/test-story/export"],
        ["POST", "/api/editorial/articles/test-story/video-check"],
        ["POST", "/api/editorial/articles/test-story/video-exception"]
    ]) {
        const response = await worker.fetch(new Request(`https://api.example.test${path}`, {
            method,
            headers: { Origin: origin, "Content-Type": "application/json" },
            body: method === "POST" ? JSON.stringify({ action: "publish", revision: 1 }) : undefined
        }), env);
        assert.equal(response.status, 401, `${method} ${path}`);
    }

    const unconfigured = await worker.fetch(new Request("https://api.example.test/api/editorial/articles", {
        headers: { Origin: origin }
    }), { SITE_ORIGINS: origin });
    assert.equal(unconfigured.status, 503);
});

test("an invalid session token is a 401, not a service outage", async function () {
    // Regression: Clerk's TokenVerificationError keeps name "Error", so the
    // Worker used to answer every bad, expired or forged token with 503.
    const origin = "https://www.mant3chmedia.co.za";
    const response = await worker.fetch(new Request("https://api.example.test/api/editorial/me", {
        headers: { Origin: origin, Authorization: "Bearer not.a.jwt" }
    }), {
        SITE_ORIGINS: origin,
        CLERK_SECRET_KEY: "sk_test_placeholder",
        EDITOR_USER_IDS: "user_editor"
    });

    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "invalid_session");
});

// ----------------------------------------------------------
// Mandatory video requirement
// ----------------------------------------------------------

import { checkArticleVideos, setVideoException, verifyVideos } from "../src/editorial.js";

const withoutVideo = () => readyArticle().content.filter((block) => block.type !== "video");

test("a story without a video stays in Draft as Video Required", async function () {
    const db = await setup({ content: withoutVideo() });
    const submit = await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);
    assert.equal(submit.code, "not_ready");
    assert.ok(submit.problems.some((problem) => problem.startsWith("Video Required")));
    assert.equal((await getArticle(db, "test-story")).status, "draft");
});

test("only an approver can grant a video exception, and it needs a reason", async function () {
    const db = await setup({ content: withoutVideo() });

    const byEditor = await setVideoException(db, "test-story", { grant: true, revision: 1, note: "No video exists." }, editor, NOW);
    assert.equal(byEditor.status, 403);

    const noReason = await setVideoException(db, "test-story", { grant: true, revision: 1, note: "" }, approver, NOW);
    assert.equal(noReason.code, "note_required");

    const granted = await setVideoException(db, "test-story", { grant: true, revision: 1, note: "Searched the club, league and SABC channels; no embeddable footage." }, approver, NOW);
    assert.equal(granted.ok, true);
    assert.equal(granted.article.videoException.grantedBy, "user_approver");

    const submit = await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);
    assert.equal(submit.ok, true);

    const actions = (await listEvents(db, "test-story")).map((event) => event.action);
    assert.ok(actions.includes("video_exception_granted"));
});

test("videos that YouTube will not embed, or that do not exist, block submission", async function () {
    const lookups = {
        not_embeddable: { lookupVideo: async () => ({ ok: false, reason: "not_embeddable" }) },
        not_found: { lookupVideo: async () => ({ ok: false, reason: "not_found" }) },
        check_failed: { lookupVideo: async () => { throw new Error("network down"); } }
    };
    for (const [expected, lookup] of Object.entries(lookups)) {
        const db = await setup();
        const submit = await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, lookup);
        assert.equal(submit.code, "not_ready", expected);
        assert.equal((await getArticle(db, "test-story")).videoCheck.videos[0].status, expected);
    }

    // No YouTube lookup at all fails closed too.
    const db = await setup();
    const submit = await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW);
    assert.equal(submit.code, "not_ready");
});

test("the recorded publisher and title must be the real YouTube channel and title", async function () {
    const article = { ...(await getArticle(await setup(), "test-story")) };

    const reupload = await verifyVideos(article, async () => ({ ok: true, authorName: "Football Clips 4U", authorUrl: "https://www.youtube.com/@clips", title: "Official match highlights" }), NOW);
    assert.equal(reupload.videos[0].status, "publisher_mismatch");
    assert.equal(reupload.status, "unverified");

    const retitled = await verifyVideos(article, async () => ({ ok: true, authorName: "Premier League", authorUrl: "https://www.youtube.com/@premierleague", title: "Something else" }), NOW);
    assert.equal(retitled.videos[0].status, "title_mismatch");

    const noReason = await verifyVideos({ ...article, content: [{ ...VIDEO, relevance: "" }] }, yt.lookupVideo, NOW);
    assert.equal(noReason.videos[0].status, "invalid");

    const wrongUrl = await verifyVideos({ ...article, content: [{ ...VIDEO, url: "https://www.youtube.com/watch?v=ZZZZZZZZZZZ" }] }, yt.lookupVideo, NOW);
    assert.equal(wrongUrl.videos[0].status, "invalid");
});

test("a client cannot mark a video as verified", function () {
    const forged = createArticleSchema.safeParse({
        id: "x-story", category: "news",
        content: [{ ...VIDEO, verification: { status: "verified" } }]
    });
    assert.equal(forged.success, false);
});

test("a video check belongs to one revision; editing needs a new check", async function () {
    const db = await setup();
    const checked = await checkArticleVideos(db, "test-story", editor.userId, NOW, yt.lookupVideo);
    assert.equal(checked.article.videoCheck.status, "verified");

    await updateArticle(db, "test-story", { revision: 1, title: "A new headline that is long enough" }, editor.userId, NOW);
    const article = await getArticle(db, "test-story");
    const { readinessProblems } = await import("../src/editorial.js");
    assert.ok(readinessProblems(article, "approve").some((problem) => problem.includes("not yet verified")));
});

test("a video removed after approval blocks publication", async function () {
    const db = await setup();
    await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);
    await transitionArticle(db, "test-story", { action: "approve", revision: 1, note: "" }, approver, NOW, yt);

    const gone = { lookupVideo: async () => ({ ok: false, reason: "not_found" }) };
    const publish = await transitionArticle(db, "test-story", { action: "publish", revision: 1, note: "" }, approver, NOW, gone);
    assert.equal(publish.code, "not_ready");
    assert.equal((await getArticle(db, "test-story")).status, "approved");
});

test("the exported record carries the server's video verification and attribution", async function () {
    const db = await setup();
    await transitionArticle(db, "test-story", { action: "submit", revision: 1, note: "" }, editor, NOW, yt);
    await transitionArticle(db, "test-story", { action: "approve", revision: 1, note: "" }, approver, NOW, yt);
    const published = await transitionArticle(db, "test-story", { action: "publish", revision: 1, note: "" }, approver, NOW, yt);

    const record = exportPublishedRecord(published.article, categoryNames);
    const video = record.content.find((block) => block.type === "video");
    assert.equal(video.verification.status, "verified");
    assert.equal(video.verification.embeddable, true);
    assert.equal(video.verification.channel, "Premier League");
    assert.equal(video.url, "https://www.youtube.com/watch?v=AbCdEfGhIjK");
    assert.ok(video.attribution.includes("Premier League"));
    assert.ok(video.attribution.includes("Not Mantech Media footage"));
});
