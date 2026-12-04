import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { resetPublishedIdCache } from "../src/reactions.js";
import { createTestD1 } from "./d1-shim.js";

const origin = "https://www.mant3chmedia.co.za";
const voterA = "11111111-2222-4333-8444-555555555555";
const voterB = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

function makeEnv(limit = async () => ({ success: true })) {
    return {
        SITE_ORIGINS: origin,
        SITE_URL: origin,
        REACTION_HASH_SECRET: "test-secret-that-is-at-least-32-characters",
        REACTION_LIMITER: { limit },
        EDITORIAL_DB: createTestD1()
    };
}

const realFetch = globalThis.fetch;

test.beforeEach(function () {
    resetPublishedIdCache();
    globalThis.fetch = async function (url) {
        assert.equal(String(url), `${origin}/data/article-ids.json`);
        return Response.json({ ids: ["real-story"] });
    };
});

test.afterEach(function () {
    globalThis.fetch = realFetch;
});

function call(env, method, voter, body, article = "real-story") {
    return worker.fetch(new Request(`https://api.example.test/api/reactions?article=${article}`, {
        method,
        headers: {
            Origin: origin,
            "Content-Type": "application/json",
            ...(voter ? { "X-Reaction-Voter": voter } : {})
        },
        body: body === undefined ? undefined : JSON.stringify(body)
    }), env);
}

test("counts start at zero for a published story", async function () {
    const response = await call(makeEnv(), "GET", voterA);
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.deepEqual(payload.counts, { interesting: 0, insightful: 0, surprising: 0, inspiring: 0, concerning: 0 });
    assert.equal(payload.current, null);
});

test("one reaction per reader: changing replaces, re-sending does not add", async function () {
    const env = makeEnv();

    let payload = await (await call(env, "PUT", voterA, { reaction: "insightful" })).json();
    assert.equal(payload.counts.insightful, 1);
    assert.equal(payload.current, "insightful");

    payload = await (await call(env, "PUT", voterA, { reaction: "insightful" })).json();
    assert.equal(payload.counts.insightful, 1);

    payload = await (await call(env, "PUT", voterA, { reaction: "concerning" })).json();
    assert.equal(payload.counts.insightful, 0);
    assert.equal(payload.counts.concerning, 1);

    payload = await (await call(env, "PUT", voterB, { reaction: "concerning" })).json();
    assert.equal(payload.counts.concerning, 2);
    assert.equal(payload.current, "concerning");

    payload = await (await call(env, "PUT", voterA, { reaction: null })).json();
    assert.equal(payload.counts.concerning, 1);
    assert.equal(payload.current, null);
});

test("the raw voter token is never stored", async function () {
    const env = makeEnv();
    await call(env, "PUT", voterA, { reaction: "inspiring" });
    const rows = env.EDITORIAL_DB.sqlite.prepare("SELECT voter_hash FROM reactions").all();
    assert.equal(rows.length, 1);
    assert.notEqual(rows[0].voter_hash, voterA);
    assert.match(rows[0].voter_hash, /^[0-9a-f]{64}$/);
});

test("invalid reactions, voters and stories are refused", async function () {
    const env = makeEnv();
    assert.equal((await call(env, "PUT", voterA, { reaction: "angry" })).status, 400);
    assert.equal((await call(env, "PUT", voterA, { reaction: "insightful", extra: 1 })).status, 400);
    assert.equal((await call(env, "PUT", "short", { reaction: "insightful" })).status, 400);
    assert.equal((await call(env, "PUT", voterA, { reaction: "insightful" }, "made-up-story")).status, 404);
    assert.equal((await call(env, "GET", voterA, undefined, "../etc")).status, 400);
});

test("reaction writes are rate limited", async function () {
    const env = makeEnv(async () => ({ success: false }));
    const response = await call(env, "PUT", voterA, { reaction: "insightful" });
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "60");
});

test("reactions stay off when not configured", async function () {
    const env = { ...makeEnv(), REACTION_HASH_SECRET: "" };
    const response = await call(env, "GET", voterA);
    assert.equal(response.status, 503);
});
