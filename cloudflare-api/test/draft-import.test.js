// Tests for the draft import (js/draft-import.js and scripts/import-drafts.mjs)
// against the real Worker, an in-memory D1 and a locally signed Clerk-style
// session. Nothing here talks to Clerk, YouTube or a production database.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generateKeyPairSync, createSign } from "node:crypto";
import { createTestD1 } from "./d1-shim.js";

const require = createRequire(import.meta.url);
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const shared = require(path.join(SITE, "js", "draft-import.js"));
const cli = await import(pathToFileURL(path.join(SITE, "scripts", "import-drafts.mjs")).href);

const ORIGIN = "https://www.mant3chmedia.co.za";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "ins_import_test", alg: "RS256", use: "sig" };

// Stub only what the Worker fetches during these tests: Clerk's JWKS (to
// verify the locally signed session) and YouTube oEmbed (never reached unless
// a video check is run). Any other network call fails the test.
const realFetch = globalThis.fetch;
globalThis.fetch = async function (url) {
    const target = String(url);
    if (target.includes("/jwks")) {
        return Response.json({ keys: [jwk] });
    }
    if (target.startsWith("https://www.youtube.com/oembed")) {
        return new Response("Not Found", { status: 404 });
    }
    throw new Error(`Unexpected network call in test: ${target}`);
};
test.after(function () {
    globalThis.fetch = realFetch;
});

const worker = (await import("../src/index.js")).default;

const b64 = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
function sessionToken(sub, { azp = ORIGIN, exp = 300 } = {}) {
    const now = Math.floor(Date.now() / 1000);
    const head = b64({ alg: "RS256", kid: "ins_import_test", typ: "JWT" });
    const body = b64({ sub, azp, iat: now - 5, nbf: now - 5, exp: now + exp, iss: "https://clerk.example.test", sid: `sess_${sub}` });
    const signature = createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey).toString("base64url");
    return `${head}.${body}.${signature}`;
}

function makeEnv() {
    return {
        SITE_ORIGINS: ORIGIN,
        CLERK_SECRET_KEY: "sk_test_placeholder_not_a_real_key",
        EDITOR_USER_IDS: "user_editor",
        APPROVER_USER_IDS: "user_approver",
        EDITORIAL_DB: createTestD1(),
        DRAFT_LIMITER: { limit: async () => ({ success: true }) }
    };
}

function client(env, token) {
    return async function (method, route, body) {
        const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
        if (token) { headers.Authorization = `Bearer ${token}`; }
        const response = await worker.fetch(new Request(`https://api.test${route}`, {
            method, headers, body: body ? JSON.stringify(body) : undefined
        }), env);
        let json = null;
        try { json = await response.json(); } catch { json = null; }
        return { status: response.status, body: json };
    };
}

const paragraph = (n) => ({ type: "paragraph", text: `Paragraph ${n}. ` + "This sentence gives readers verified context about the story. ".repeat(10).trim() });

function draft(id, overrides = {}) {
    const base = {
        status: "awaiting_approval",
        preparedOn: "2026-12-04",
        preparedBy: "AI assistant (test)",
        article: {
            id,
            title: "A complete test story headline",
            description: "A summary that is long enough to pass the fifty character minimum rule.",
            category: "premier-league",
            topics: ["football"],
            content: [
                paragraph(1),
                { type: "video", provider: "youtube", id: "AbCdEfGhIjK", title: "Official highlights", publisher: "Premier League", url: "https://www.youtube.com/watch?v=AbCdEfGhIjK", relevance: "Official highlights of the match this story reports." },
                paragraph(2), paragraph(3),
                { type: "source", text: "Premier League: official result", url: "https://www.premierleague.com/" }
            ],
            image: { url: "https://example.com/photo.jpg", alt: "Players on a pitch", creditText: "Example, CC BY 4.0", creditUrl: "https://example.com/licence", rights: "creative-commons" },
            researchNotes: "Checked against the official result.",
            aiAssisted: true
        },
        sources: [{ title: "Premier League: official result", url: "https://www.premierleague.com/" }],
        video: { videos: [{ title: "Official highlights", publisher: "Premier League", url: "https://www.youtube.com/watch?v=AbCdEfGhIjK", relevance: "Official highlights.", dateChecked: "2026-12-04" }], searches: ["test search"] }
    };
    return { fileName: `${id}.json`, draft: { ...base, ...overrides, article: { ...base.article, ...(overrides.article || {}) } } };
}

test("checkDraft blocks drafts that are not ready for review", function () {
    const cases = {
        "no video": draft("a", { article: { content: draft("a").draft.article.content.filter((block) => block.type !== "video") } }),
        "unverified image rights": draft("b", { article: { image: { ...draft("b").draft.article.image, rights: "unverified" } } }),
        "approval fields": draft("c", { approvedBy: "someone", approvedAt: "2026-12-04T00:00:00Z" }),
        "hand-made video verification": draft("d", { article: { content: draft("d").draft.article.content.map((block) => block.type === "video" ? { ...block, verification: { status: "verified" } } : block) } }),
        "too short": draft("e", { article: { content: [paragraph(1), ...draft("e").draft.article.content.slice(1, 2), { type: "paragraph", text: "Short." }, { type: "paragraph", text: "Also short." }, draft("e").draft.article.content[4]] } }),
        "not finished": draft("f", { status: "researching" }),
        "no source": draft("g", { article: { content: draft("g").draft.article.content.filter((block) => block.type !== "source") } }),
        "missing relevance": draft("h", { article: { content: draft("h").draft.article.content.map((block) => block.type === "video" ? { ...block, relevance: "" } : block) } })
    };
    for (const [name, entry] of Object.entries(cases)) {
        const result = shared.checkDraft(entry.draft);
        assert.ok(result.problems.length > 0, `${name} should be blocked`);
    }
    assert.deepEqual(shared.checkDraft(draft("ok-story").draft).problems, []);
});

test("planImport reports duplicates in a batch and stories already in the desk", function () {
    const plan = shared.planImport([draft("one"), draft("two"), draft("one")], ["two"]);
    assert.deepEqual(plan.map((item) => item.action), ["create", "exists", "blocked"]);
    assert.match(plan[2].problems.join(" "), /Duplicate story ID/);
});

test("import creates unapproved Draft stories with the content unchanged, and is idempotent", async function () {
    const env = makeEnv();
    const call = client(env, sessionToken("user_editor"));
    const entries = [draft("story-one"), draft("story-two")];

    const results = await shared.runImport(entries, shared.planImport(entries, []), (payload) => call("POST", "/api/editorial/articles", payload));
    assert.deepEqual(results.map((item) => item.action), ["created", "created"]);

    for (const entry of entries) {
        const stored = await call("GET", `/api/editorial/articles/${entry.draft.article.id}`);
        assert.equal(stored.status, 200);
        const article = stored.body.article;
        assert.equal(article.status, "draft");
        assert.equal(article.revision, 1);
        assert.equal(article.approvedBy, null);
        assert.equal(article.approvedAt, null);
        assert.equal(article.publishedAt, null);
        assert.equal(article.videoCheck, null);
        assert.deepEqual(article.content, entry.draft.article.content);
        assert.equal(article.title, entry.draft.article.title);
        assert.match(article.researchNotes, /SOURCES[\s\S]*premierleague\.com/);
        assert.match(article.researchNotes, /VIDEO RESEARCH/);
        assert.equal(stored.body.video, "unchecked");
    }

    // An editor changes one story; a second run must not touch it or duplicate anything.
    const edited = await call("PUT", "/api/editorial/articles/story-one", { revision: 1, title: "Edited by the editor in the desk" });
    assert.equal(edited.status, 200);
    const list = await call("GET", "/api/editorial/articles");
    const again = await shared.runImport(entries, shared.planImport(entries, list.body.articles.map((a) => a.id)), (payload) => call("POST", "/api/editorial/articles", payload));
    assert.deepEqual(again.map((item) => item.action), ["exists", "exists"]);
    // Even without the list (a stale plan), the API's 409 is reported as "exists".
    const stale = await shared.runImport(entries, shared.planImport(entries, []), (payload) => call("POST", "/api/editorial/articles", payload));
    assert.deepEqual(stale.map((item) => item.action), ["exists", "exists"]);

    const after = await call("GET", "/api/editorial/articles");
    assert.equal(after.body.articles.length, 2);
    const storyOne = await call("GET", "/api/editorial/articles/story-one");
    assert.equal(storyOne.body.article.title, "Edited by the editor in the desk");
    assert.equal(storyOne.body.article.revision, 2);
});

test("an imported story cannot be submitted or approved until the desk's video check passes", async function () {
    const env = makeEnv();
    const editorCall = client(env, sessionToken("user_editor"));
    const approverCall = client(env, sessionToken("user_approver"));
    const entries = [draft("needs-check")];
    await shared.runImport(entries, shared.planImport(entries, []), (payload) => editorCall("POST", "/api/editorial/articles", payload));

    const submit = await editorCall("POST", "/api/editorial/articles/needs-check/transition", { action: "submit", revision: 1 });
    assert.equal(submit.status, 422);
    const approve = await approverCall("POST", "/api/editorial/articles/needs-check/transition", { action: "approve", revision: 1 });
    assert.notEqual(approve.status, 200);
    const stored = await approverCall("GET", "/api/editorial/articles/needs-check");
    assert.equal(stored.body.article.status, "draft");
    assert.equal(stored.body.article.approvedBy, null);
});

test("authentication failures stop the import and create nothing", async function () {
    const env = makeEnv();
    const entries = [draft("auth-one"), draft("auth-two"), draft("auth-three")];
    const cases = [
        ["no token", client(env, null)],
        ["expired token", client(env, sessionToken("user_editor", { exp: -60 }))],
        ["token for another site", client(env, sessionToken("user_editor", { azp: "https://evil.example" }))],
        ["user not on the allowlist", client(env, sessionToken("user_stranger"))]
    ];
    for (const [name, call] of cases) {
        const results = await shared.runImport(entries, shared.planImport(entries, []), (payload) => call("POST", "/api/editorial/articles", payload));
        assert.equal(results[0].action, "failed", name);
        assert.ok(results.slice(1).every((item) => item.action === "failed" && /not attempted/.test(item.result)), `${name}: should stop after the first failure`);
    }
    const list = await client(env, sessionToken("user_editor"))("GET", "/api/editorial/articles");
    assert.equal(list.body.articles.length, 0);
});

test("the payload never carries approval or verification fields, and the API refuses them if added", async function () {
    const payload = shared.toCreatePayload(draft("payload-check").draft, "payload-check.json");
    assert.deepEqual(Object.keys(payload).sort(), ["aiAssisted", "category", "content", "description", "id", "image", "researchNotes", "status", "title", "topics"]);
    assert.equal(payload.status, "draft");
    const env = makeEnv();
    const call = client(env, sessionToken("user_editor"));
    const forged = await call("POST", "/api/editorial/articles", { ...payload, id: "forged", approvedBy: "user_approver" });
    assert.equal(forged.status, 400);
    const forgedVideo = await call("POST", "/api/editorial/articles", {
        ...payload, id: "forged-video",
        content: payload.content.map((block) => block.type === "video" ? { ...block, verification: { status: "verified" } } : block)
    });
    assert.equal(forgedVideo.status, 400);
    const published = await call("POST", "/api/editorial/articles", { ...payload, id: "forged-status", status: "published" });
    assert.equal(published.status, 400);
});

test("every prepared draft in _editorial/drafts passes the server rules and imports intact", async function (t) {
    const draftDir = path.join(SITE, "_editorial", "drafts");
    const entries = fs.existsSync(draftDir) ? cli.readDrafts(draftDir) : [];
    if (entries.length === 0) {
        // Nothing is waiting for review (published drafts move to _editorial/published).
        t.skip("no drafts are waiting for review");
        return;
    }
    const plan = await cli.planWithServerRules(entries, []);
    const blocked = plan.filter((item) => item.action === "blocked");
    assert.deepEqual(blocked.map((item) => `${item.id}: ${item.problems.join("; ")}`), []);

    const env = makeEnv();
    const call = client(env, sessionToken("user_editor"));
    const results = await shared.runImport(entries, plan, (payload) => call("POST", "/api/editorial/articles", payload));
    assert.equal(results.filter((item) => item.action === "created").length, entries.length);
    for (const entry of entries) {
        const stored = await call("GET", `/api/editorial/articles/${entry.draft.article.id}`);
        assert.equal(stored.body.article.status, "draft");
        assert.deepEqual(stored.body.article.content, entry.draft.article.content);
        assert.deepEqual(stored.body.article.image, entry.draft.article.image);
        assert.equal(stored.body.article.approvedBy, null);
    }
    assert.ok(fs.existsSync(path.join(SITE, "js", "draft-import.js")));
});
