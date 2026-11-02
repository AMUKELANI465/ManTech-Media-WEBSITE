import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const origin = "https://www.mant3chmedia.co.za";
const baseEnv = {
    SITE_ORIGINS: `${origin},http://localhost:5500`,
    ENQUIRY_LIMITER: {
        limit: async function () {
            return { success: true };
        }
    },
    DRAFT_LIMITER: {
        limit: async function () {
            return { success: true };
        }
    }
};

test("health endpoint returns a cache-safe success response", async function () {
    const response = await worker.fetch(
        new Request("https://api.example.test/health"),
        baseEnv
    );

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await response.json(), { ok: true });
});

test("preflight permits only a configured origin", async function () {
    const response = await worker.fetch(new Request(
        "https://api.example.test/api/advertise",
        {
            method: "OPTIONS",
            headers: { Origin: origin }
        }
    ), baseEnv);

    assert.equal(response.status, 204);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
});

test("preflight rejects an unconfigured origin", async function () {
    const response = await worker.fetch(new Request(
        "https://api.example.test/api/advertise",
        {
            method: "OPTIONS",
            headers: { Origin: "https://attacker.example" }
        }
    ), baseEnv);

    assert.equal(response.status, 403);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
});

test("advertising enquiries fail closed when Turnstile is not configured", async function () {
    const response = await worker.fetch(new Request(
        "https://api.example.test/api/advertise",
        {
            method: "POST",
            headers: {
                Origin: origin,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                companyName: "Example Co",
                contactPerson: "A Reader",
                businessEmail: "reader@example.com",
                advertisingInterest: "Sponsored article",
                campaignDescription: "We would like to discuss a sponsored technology feature.",
                advertisingBudget: "",
                website: "",
                turnstileToken: "not-a-real-token"
            })
        }
    ), baseEnv);

    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, "spam_protection_unconfigured");
});

test("unknown routes do not expose service details", async function () {
    const response = await worker.fetch(
        new Request("https://api.example.test/api/admin"),
        baseEnv
    );

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
        error: {
            code: "not_found",
            message: "This API route does not exist."
        }
    });
});
