import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import worker from "../src/index.js";
import { priceInCents, resetCatalogueCache, DOWNLOAD_LIMIT } from "../src/shop.js";
import { createTestD1 } from "./d1-shim.js";

const origin = "https://www.mant3chmedia.co.za";
const api = "https://api.example.test";
const SECRET = "sk_test_abc123";

const book = {
    slug: "grow-your-letter",
    title: "Grow Your Letter",
    checkout: "paystack",
    price: { amount: 80, currency: "ZAR" },
    launchOffer: { endsOn: "2999-03-09", priceAfter: 160 }
};

function makeEnv(overrides = {}) {
    return {
        SITE_ORIGINS: origin,
        SITE_URL: origin,
        PAYSTACK_SECRET_KEY: SECRET,
        DOWNLOAD_TOKEN_SECRET: "download-secret-that-is-at-least-32-characters",
        RESEND_API_KEY: "re_test",
        RESEND_FROM_EMAIL: "Mantech Media <shop@example.test>",
        ENQUIRY_TO_EMAIL: "editor@example.test",
        CHECKOUT_LIMITER: { limit: async () => ({ success: true }) },
        EDITORIAL_DB: createTestD1(),
        LIBRARY_FILES: {
            get: async (key) => (key === "grow-your-letter.pdf" ? { body: "%PDF-full-book" } : null)
        },
        ...overrides
    };
}

const realFetch = globalThis.fetch;
let paystack;
let emails;

test.beforeEach(function () {
    resetCatalogueCache();
    emails = [];
    paystack = { initialized: [], verify: {}, initializeOk: true };
    globalThis.fetch = async function (url, init = {}) {
        const href = String(url);
        if (href === `${origin}/data/library.json`) {
            return Response.json({ publications: [book, { ...book, slug: "free-one", checkout: undefined }] });
        }
        if (href === "https://api.paystack.co/transaction/initialize") {
            assert.equal(init.headers.Authorization, `Bearer ${SECRET}`);
            const body = JSON.parse(init.body);
            paystack.initialized.push(body);
            if (!paystack.initializeOk) {
                return Response.json({ status: false }, { status: 400 });
            }
            return Response.json({ status: true, data: { authorization_url: `https://checkout.paystack.com/${body.reference}`, reference: body.reference } });
        }
        if (href.startsWith("https://api.paystack.co/transaction/verify/")) {
            const reference = decodeURIComponent(href.split("/").pop());
            const data = paystack.verify[reference];
            return data ? Response.json({ status: true, data }) : Response.json({ status: false }, { status: 404 });
        }
        if (href === "https://api.resend.com/emails") {
            emails.push(JSON.parse(init.body));
            return Response.json({ id: "email" });
        }
        throw new Error(`Unexpected fetch ${href}`);
    };
});

test.afterEach(function () {
    globalThis.fetch = realFetch;
});

function post(env, path, body, headers = { Origin: origin }) {
    return worker.fetch(new Request(`${api}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body)
    }), env);
}

async function checkout(env, email = "Reader@Example.com") {
    const response = await post(env, "/api/shop/checkout", { slug: "grow-your-letter", email });
    assert.equal(response.status, 200);
    return response.json();
}

test("the price comes from the catalogue, with the launch offer, never from the browser", function () {
    assert.equal(priceInCents(book, "2026-12-09"), 8000);
    assert.equal(priceInCents({ ...book, launchOffer: { endsOn: "2027-03-09", priceAfter: 160 } }, "2027-03-10"), 16000);
    assert.equal(priceInCents({ ...book, launchOffer: { days: 7, priceAfter: 160 } }, "2030-01-01"), 8000);
});

test("checkout creates a pending order and sends the buyer to Paystack for R80.00", async function () {
    const env = makeEnv();
    const payload = await checkout(env);
    assert.match(payload.reference, /^MM-[A-F0-9]{24}$/);
    assert.equal(payload.authorizationUrl, `https://checkout.paystack.com/${payload.reference}`);
    assert.equal(payload.amount, "R80.00");

    const sent = paystack.initialized[0];
    assert.equal(sent.amount, 8000);
    assert.equal(sent.currency, "ZAR");
    assert.equal(sent.email, "reader@example.com");
    assert.equal(sent.callback_url, `${origin}/library/checkout/?reference=${payload.reference}`);

    const order = await env.EDITORIAL_DB.prepare("SELECT * FROM library_orders").first();
    assert.equal(order.status, "pending");
    assert.equal(order.amount_cents, 8000);
});

test("checkout refuses books that are not on online sale, bad emails and other origins", async function () {
    const env = makeEnv();
    assert.equal((await post(env, "/api/shop/checkout", { slug: "free-one", email: "a@b.co" })).status, 404);
    assert.equal((await post(env, "/api/shop/checkout", { slug: "missing", email: "a@b.co" })).status, 404);
    assert.equal((await post(env, "/api/shop/checkout", { slug: "grow-your-letter", email: "nope" })).status, 400);
    assert.equal((await post(env, "/api/shop/checkout", { slug: "grow-your-letter", email: "a@b.co", amount: 1 })).status, 400);
    assert.equal((await post(env, "/api/shop/checkout", { slug: "grow-your-letter", email: "a@b.co" }, { Origin: "https://evil.example" })).status, 403);
});

test("checkout fails closed without its secrets, database or file store", async function () {
    for (const missing of ["PAYSTACK_SECRET_KEY", "DOWNLOAD_TOKEN_SECRET", "EDITORIAL_DB", "LIBRARY_FILES"]) {
        const response = await post(makeEnv({ [missing]: undefined }), "/api/shop/checkout", { slug: "grow-your-letter", email: "a@b.co" });
        assert.equal(response.status, 503, missing);
    }
});

test("an unpaid order gives no download; a verified payment delivers once, by email too", async function () {
    const env = makeEnv();
    const { reference } = await checkout(env);

    let response = await post(env, "/api/shop/confirm", { reference });
    assert.equal((await response.json()).status, "pending");

    paystack.verify[reference] = { status: "success", reference, amount: 8000, currency: "ZAR", id: 991 };
    response = await post(env, "/api/shop/confirm", { reference });
    const paid = await response.json();
    assert.equal(paid.status, "paid");
    assert.equal(paid.emailedTo, "reader@example.com");
    assert.equal(paid.downloadLimit, DOWNLOAD_LIMIT);
    assert.ok(paid.downloadUrl.startsWith(`${api}/api/shop/download?reference=${reference}&token=`));

    // Confirming again (or a webhook) never sends a second email.
    await post(env, "/api/shop/confirm", { reference });
    assert.equal(emails.length, 2);
    assert.deepEqual(emails.map((email) => email.to[0]).sort(), ["editor@example.test", "reader@example.com"]);
    assert.ok(emails.find((email) => email.to[0] === "reader@example.com").text.includes(paid.downloadUrl));

    const download = await worker.fetch(new Request(paid.downloadUrl), env);
    assert.equal(download.status, 200);
    assert.equal(download.headers.get("Content-Type"), "application/pdf");
    assert.match(download.headers.get("Content-Disposition"), /grow-your-letter-mantech-media\.pdf/);
    assert.equal(await download.text(), "%PDF-full-book");
});

test("a payment with the wrong amount or currency is held for review, not delivered", async function () {
    const env = makeEnv();
    const { reference } = await checkout(env);
    paystack.verify[reference] = { status: "success", reference, amount: 100, currency: "ZAR", id: 1 };
    const payload = await (await post(env, "/api/shop/confirm", { reference })).json();
    assert.equal(payload.status, "review");
    assert.equal(payload.downloadUrl, undefined);
    assert.equal(emails.length, 0);
});

test("download links need the right token and stop at the download limit", async function () {
    const env = makeEnv();
    const { reference } = await checkout(env);
    paystack.verify[reference] = { status: "success", reference, amount: 8000, currency: "ZAR", id: 2 };
    const { downloadUrl } = await (await post(env, "/api/shop/confirm", { reference })).json();

    const forged = downloadUrl.replace(/token=[^&]+/, "token=forged");
    assert.equal((await worker.fetch(new Request(forged), env)).status, 403);

    for (let count = 0; count < DOWNLOAD_LIMIT; count += 1) {
        assert.equal((await worker.fetch(new Request(downloadUrl), env)).status, 200);
    }
    assert.equal((await worker.fetch(new Request(downloadUrl), env)).status, 429);
});

test("the webhook only prompts a check with Paystack, and rejects a bad signature", async function () {
    const env = makeEnv();
    const { reference } = await checkout(env);
    const body = JSON.stringify({ event: "charge.success", data: { reference, amount: 8000, currency: "ZAR" } });
    const webhook = (signature) => worker.fetch(new Request(`${api}/api/shop/paystack-webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(signature ? { "x-paystack-signature": signature } : {}) },
        body
    }), env);

    assert.equal((await webhook("0".repeat(128))).status, 401);

    // A correctly signed webhook still delivers nothing until Paystack's verify API agrees.
    const signature = createHmac("sha512", SECRET).update(body).digest("hex");
    assert.equal((await webhook(signature)).status, 200);
    let order = await env.EDITORIAL_DB.prepare("SELECT status FROM library_orders").first();
    assert.equal(order.status, "pending");

    paystack.verify[reference] = { status: "success", reference, amount: 8000, currency: "ZAR", id: 3 };
    assert.equal((await webhook(signature)).status, 200);
    order = await env.EDITORIAL_DB.prepare("SELECT status FROM library_orders").first();
    assert.equal(order.status, "paid");
    assert.equal(emails.length, 2);
});

test("a failed Paystack start marks the order failed and tells the buyer to retry", async function () {
    const env = makeEnv();
    paystack.initializeOk = false;
    const response = await post(env, "/api/shop/checkout", { slug: "grow-your-letter", email: "a@b.co" });
    assert.equal(response.status, 502);
    const order = await env.EDITORIAL_DB.prepare("SELECT status FROM library_orders").first();
    assert.equal(order.status, "failed");
});

test("the real published catalogue: Grow Your Letter is paused, or on Paystack sale at its launch price", async function () {
    const { readFileSync } = await import("node:fs");
    const real = JSON.parse(readFileSync(new URL("../../data/library.json", import.meta.url), "utf8"));
    const env = makeEnv();
    globalThis.fetch = async function (url, init = {}) {
        const href = String(url);
        if (href === `${origin}/data/library.json`) {
            return Response.json(real);
        }
        if (href === "https://api.paystack.co/transaction/initialize") {
            const body = JSON.parse(init.body);
            paystack.initialized.push(body);
            return Response.json({ status: true, data: { authorization_url: `https://checkout.paystack.com/${body.reference}` } });
        }
        throw new Error(`Unexpected fetch ${href}`);
    };
    const response = await post(env, "/api/shop/checkout", { slug: "grow-your-letter", email: "reader@example.com" });
    const record = real.publications.find((item) => item.slug === "grow-your-letter");
    if (record.onSaleSoon === true) {
        assert.equal(response.status, 404, "paused: no payment can start");
        assert.equal(paystack.initialized.length, 0);
        return;
    }
    assert.equal(response.status, 200);
    const today = new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 10);
    assert.equal(paystack.initialized[0].amount, priceInCents(record, today));
});

test("onSaleSoon pauses buying on the server too", async function () {
    const env = makeEnv();
    globalThis.fetch = async function (url) {
        if (String(url) === `${origin}/data/library.json`) {
            return Response.json({ publications: [{ ...book, onSaleSoon: true }] });
        }
        throw new Error(`Unexpected fetch ${url}`);
    };
    const response = await post(env, "/api/shop/checkout", { slug: "grow-your-letter", email: "a@b.co" });
    assert.equal(response.status, 404);
    assert.equal(await env.EDITORIAL_DB.prepare("SELECT COUNT(*) AS n FROM library_orders").first().then((row) => row.n), 0);
});
