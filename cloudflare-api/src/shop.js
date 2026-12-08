// @ts-check

// ==========================================================
// Mantech Media Library shop: Paystack checkout
//
//   POST /api/shop/checkout          { slug, email } -> { authorizationUrl, reference }
//   POST /api/shop/confirm           { reference }   -> { status, downloadUrl? }
//   POST /api/shop/paystack-webhook  Paystack's server-to-server notification
//   GET  /api/shop/download?reference=&token=        -> the PDF
//
// Rules:
// - The price is never taken from the browser. It is read from the
//   published catalogue (SITE_URL/data/library.json), including a running
//   launch offer, and only for publications with "checkout": "paystack".
// - An order is marked paid only after Paystack's verify API confirms
//   status "success" with the exact amount and currency. Webhooks are only
//   a prompt to check: their contents are never trusted on their own.
// - The full PDF lives in a private R2 bucket (LIBRARY_FILES), never on the
//   public site. A download link is an HMAC of the order reference, valid
//   for DOWNLOAD_DAYS days and DOWNLOAD_LIMIT downloads.
// - Secrets: PAYSTACK_SECRET_KEY, DOWNLOAD_TOKEN_SECRET (wrangler secret put).
// ==========================================================

import { z } from "zod";

const PAYSTACK_API = "https://api.paystack.co";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REFERENCE = /^MM-[A-F0-9]{24}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CATALOGUE_CACHE_MS = 5 * 60 * 1000;
export const DOWNLOAD_DAYS = 30;
export const DOWNLOAD_LIMIT = 10;
const MAX_SHOP_BODY_BYTES = 4 * 1024;

const checkoutSchema = z.object({
    slug: z.string().regex(SLUG).max(80),
    email: z.email().max(254)
}).strict();

const confirmSchema = z.object({
    reference: z.string().regex(REFERENCE)
}).strict();

/** @type {{ site: string; loadedAt: number; publications: any[] } | null} */
let catalogueCache = null;

/** For tests. */
export function resetCatalogueCache() {
    catalogueCache = null;
}

/**
 * @typedef {{
 *   jsonResponse: (payload: unknown, status: number, origin?: string, extra?: Record<string, string>) => Response;
 *   apiError: (status: number, code: string, message: string, origin?: string, extra?: Record<string, string>) => Response;
 *   readJsonBody: (request: Request, max: number) => Promise<{ ok: true; value: unknown } | { ok: false; status: number; message: string }>;
 *   applyRateLimit: (binding: RateLimit | undefined, key: string, origin: string) => Promise<Response | null>;
 *   sendEmail: (env: Env, message: { to: string; subject: string; text: string; html: string; replyTo?: string }) => Promise<boolean>;
 * }} Helpers
 */

/** @param {unknown} error */
function errorName(error) {
    return error instanceof Error ? error.name : "UnknownError";
}

/** Today's date in South Africa (UTC+2), as YYYY-MM-DD. */
export function southAfricanToday(now = Date.now()) {
    return new Date(now + 2 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * The price today in cents, matching scripts/library-core.js: the launch
 * price until launchOffer.endsOn, then launchOffer.priceAfter. With no endsOn
 * (the first week of sales has not started) the launch price applies.
 * @param {any} publication
 * @param {string} today
 */
export function priceInCents(publication, today) {
    let amount = Number(publication && publication.price && publication.price.amount);
    const offer = publication && publication.launchOffer;
    if (offer && ISO_DATE.test(String(offer.endsOn)) && Number.isFinite(Number(offer.priceAfter)) && today > offer.endsOn) {
        amount = Number(offer.priceAfter);
    }
    return Number.isFinite(amount) ? Math.round(amount * 100) : NaN;
}

/** @param {number} cents */
function rand(cents) {
    return `R${(cents / 100).toFixed(2)}`;
}

/**
 * @param {string} siteURL
 * @returns {Promise<any[] | null>}
 */
async function publishedCatalogue(siteURL) {
    const now = Date.now();
    if (catalogueCache && catalogueCache.site === siteURL && now - catalogueCache.loadedAt < CATALOGUE_CACHE_MS) {
        return catalogueCache.publications;
    }
    try {
        const response = await fetch(new URL("/data/library.json", siteURL), {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(5000),
            cf: { cacheTtl: 60 }
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const payload = /** @type {any} */ (await response.json());
        const publications = Array.isArray(payload && payload.publications) ? payload.publications : [];
        catalogueCache = { site: siteURL, loadedAt: now, publications };
        return publications;
    } catch (error) {
        console.error("Could not load the Library catalogue", errorName(error));
        return catalogueCache ? catalogueCache.publications : null;
    }
}

/**
 * A publication that may be bought online right now, with its price.
 * @param {Env} env
 * @param {string} slug
 */
async function productFor(env, slug) {
    const site = String(env.SITE_URL || "");
    const publications = await publishedCatalogue(site);
    if (!publications) {
        return { ok: /** @type {const} */ (false), reason: "catalogue_unavailable" };
    }
    const publication = publications.find(function (item) {
        // Everything in data/library.json is published (drafts never are).
        return item && item.slug === slug;
    });
    // "onSaleSoon" pauses buying (for example until Paystack approves the account).
    if (!publication || publication.checkout !== "paystack" || publication.onSaleSoon === true) {
        return { ok: /** @type {const} */ (false), reason: "not_for_sale" };
    }
    const amountCents = priceInCents(publication, southAfricanToday());
    if (!Number.isInteger(amountCents) || amountCents <= 0 || (publication.price && publication.price.currency) !== "ZAR") {
        return { ok: /** @type {const} */ (false), reason: "not_for_sale" };
    }
    return { ok: /** @type {const} */ (true), slug, title: String(publication.title || slug), amountCents };
}

/** @param {Env} env */
function paystackKey(env) {
    const key = String(env.PAYSTACK_SECRET_KEY || "").trim();
    return /^sk_(test|live)_[A-Za-z0-9]+$/.test(key) ? key : "";
}

/** @param {Env} env */
function downloadSecret(env) {
    const secret = String(env.DOWNLOAD_TOKEN_SECRET || "");
    return secret.length >= 32 ? secret : "";
}

/**
 * @param {string} path
 * @param {string} key
 * @param {RequestInit} [init]
 * @returns {Promise<{ ok: boolean; status: number; body: any }>}
 */
async function paystack(path, key, init) {
    const response = await fetch(`${PAYSTACK_API}${path}`, {
        ...init,
        headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            Accept: "application/json"
        },
        signal: AbortSignal.timeout(10000)
    });
    let body = null;
    try {
        body = await response.json();
    } catch {
        body = null;
    }
    return { ok: response.ok, status: response.status, body };
}

/** @param {ArrayBuffer} buffer */
function toHex(buffer) {
    return [...new Uint8Array(buffer)].map(function (byte) {
        return byte.toString(16).padStart(2, "0");
    }).join("");
}

/** @param {ArrayBuffer} buffer */
function toBase64URL(buffer) {
    let binary = "";
    for (const byte of new Uint8Array(buffer)) {
        binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * @param {string} secret
 * @param {string} message
 * @param {"SHA-256" | "SHA-512"} hash
 */
async function hmac(secret, message, hash) {
    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(secret),
        { name: "HMAC", hash },
        false,
        ["sign"]
    );
    return crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
}

/**
 * @param {string} a
 * @param {string} b
 */
function sameString(a, b) {
    if (a.length !== b.length) {
        return false;
    }
    let difference = 0;
    for (let index = 0; index < a.length; index += 1) {
        difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
    }
    return difference === 0;
}

/**
 * @param {Env} env
 * @param {string} reference
 */
export async function downloadToken(env, reference) {
    return toBase64URL(await hmac(downloadSecret(env), `library-download:${reference}`, "SHA-256"));
}

function newReference() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    return `MM-${[...bytes].map(function (byte) {
        return byte.toString(16).padStart(2, "0");
    }).join("").toUpperCase()}`;
}

/**
 * @param {string} iso
 */
function downloadExpiry(iso) {
    return new Date(Date.parse(iso) + DOWNLOAD_DAYS * 24 * 3600 * 1000).toISOString();
}

/**
 * @param {string} apiOrigin
 * @param {Env} env
 * @param {string} reference
 */
async function downloadURL(apiOrigin, env, reference) {
    const token = await downloadToken(env, reference);
    return `${apiOrigin}/api/shop/download?reference=${encodeURIComponent(reference)}&token=${encodeURIComponent(token)}`;
}

/** @param {string} value */
function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * Confirm an order with Paystack's verify API and, the first time it is
 * paid, mark it and send the emails. Safe to call any number of times.
 * @param {Env} env
 * @param {string} reference
 * @param {string} apiOrigin
 * @param {Helpers} helpers
 * @returns {Promise<{ state: "paid" | "pending" | "failed" | "review" | "not_found" | "unavailable"; order?: any }>}
 */
export async function confirmOrder(env, reference, apiOrigin, helpers) {
    const db = env.EDITORIAL_DB;
    const key = paystackKey(env);
    if (!db || !key || !downloadSecret(env)) {
        return { state: "unavailable" };
    }
    let order = await db.prepare("SELECT * FROM library_orders WHERE reference = ?").bind(reference).first();
    if (!order) {
        return { state: "not_found" };
    }
    if (order.status !== "paid") {
        if (order.status === "review") {
            return { state: "review", order };
        }
        let verified;
        try {
            verified = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`, key, { method: "GET" });
        } catch (error) {
            console.error("Paystack verify failed", errorName(error));
            return { state: "unavailable", order };
        }
        const data = verified.body && verified.body.data;
        if (!verified.ok || !data) {
            return { state: verified.status === 404 ? "pending" : "unavailable", order };
        }
        if (data.status !== "success") {
            if (data.status === "failed" || data.status === "abandoned" || data.status === "reversed") {
                await db.prepare("UPDATE library_orders SET status = 'failed' WHERE reference = ? AND status = 'pending'").bind(reference).run();
                return { state: "failed", order };
            }
            return { state: "pending", order };
        }
        if (data.reference !== reference || Number(data.amount) !== Number(order.amount_cents) || String(data.currency).toUpperCase() !== order.currency) {
            console.error("Paystack payment does not match the order", reference);
            await db.prepare("UPDATE library_orders SET status = 'review' WHERE reference = ? AND status = 'pending'").bind(reference).run();
            return { state: "review", order };
        }
        await db.prepare(
            "UPDATE library_orders SET status = 'paid', paid_at = ?, paystack_id = ? WHERE reference = ? AND status = 'pending'"
        ).bind(new Date().toISOString(), String(data.id || ""), reference).run();
        order = await db.prepare("SELECT * FROM library_orders WHERE reference = ?").bind(reference).first();
        if (!order || order.status !== "paid") {
            return { state: "unavailable" };
        }
    }

    await sendOrderEmails(env, order, apiOrigin, helpers);
    const latest = await db.prepare("SELECT * FROM library_orders WHERE reference = ?").bind(reference).first();
    return { state: "paid", order: latest || order };
}

/**
 * Sends the buyer their link and tells the editor, each at most once.
 * @param {Env} env
 * @param {any} order
 * @param {string} apiOrigin
 * @param {Helpers} helpers
 */
async function sendOrderEmails(env, order, apiOrigin, helpers) {
    const db = /** @type {D1Database} */ (env.EDITORIAL_DB);
    const now = new Date().toISOString();
    const link = await downloadURL(apiOrigin, env, order.reference);
    const expires = downloadExpiry(order.paid_at).slice(0, 10);

    if (!order.buyer_emailed_at) {
        const claimed = await db.prepare(
            "UPDATE library_orders SET buyer_emailed_at = ? WHERE reference = ? AND buyer_emailed_at IS NULL"
        ).bind(now, order.reference).run();
        if (claimed.meta.changes === 1) {
            const sent = await helpers.sendEmail(env, {
                to: order.email,
                subject: `Your copy of ${order.title}`,
                text: [
                    `Thank you for buying ${order.title} (${rand(order.amount_cents)}).`,
                    "",
                    `Download your PDF: ${link}`,
                    "",
                    `The link works until ${expires}, for up to ${DOWNLOAD_LIMIT} downloads. Save the PDF to your device.`,
                    `Order reference: ${order.reference}`,
                    "",
                    "Mantech Media"
                ].join("\n"),
                html: `<p>Thank you for buying <strong>${escapeHTML(order.title)}</strong> (${rand(order.amount_cents)}).</p>
<p><a href="${escapeHTML(link)}">Download your PDF</a></p>
<p>The link works until ${escapeHTML(expires)}, for up to ${DOWNLOAD_LIMIT} downloads. Save the PDF to your device.</p>
<p>Order reference: ${escapeHTML(order.reference)}</p>
<p>Mantech Media</p>`
            });
            if (!sent) {
                // Let a later confirmation try again.
                await db.prepare("UPDATE library_orders SET buyer_emailed_at = NULL WHERE reference = ?").bind(order.reference).run();
            }
        }
    }

    const editor = String(env.ENQUIRY_TO_EMAIL || "").trim();
    if (!order.editor_emailed_at && z.email().safeParse(editor).success) {
        const claimed = await db.prepare(
            "UPDATE library_orders SET editor_emailed_at = ? WHERE reference = ? AND editor_emailed_at IS NULL"
        ).bind(now, order.reference).run();
        if (claimed.meta.changes === 1) {
            const sent = await helpers.sendEmail(env, {
                to: editor,
                replyTo: order.email,
                subject: `New Library order: ${order.title} (${rand(order.amount_cents)})`,
                text: `${order.email} bought ${order.title} for ${rand(order.amount_cents)}.\nReference: ${order.reference}\nPaystack transaction: ${order.paystack_id || "n/a"}`,
                html: `<p>${escapeHTML(order.email)} bought <strong>${escapeHTML(order.title)}</strong> for ${rand(order.amount_cents)}.</p><p>Reference: ${escapeHTML(order.reference)}<br>Paystack transaction: ${escapeHTML(order.paystack_id || "n/a")}</p>`
            });
            if (!sent) {
                await db.prepare("UPDATE library_orders SET editor_emailed_at = NULL WHERE reference = ?").bind(order.reference).run();
            }
        }
    }
}

/**
 * @param {Request} request
 * @param {Env} env
 * @param {string} origin
 * @param {Helpers} helpers
 */
async function handleCheckout(request, env, origin, helpers) {
    const { jsonResponse, apiError } = helpers;
    const limited = await helpers.applyRateLimit(env.CHECKOUT_LIMITER, `checkout:${request.headers.get("CF-Connecting-IP") || "unknown"}`, origin);
    if (limited) {
        return limited;
    }
    const body = await helpers.readJsonBody(request, MAX_SHOP_BODY_BYTES);
    if (!body.ok) {
        return apiError(body.status, "invalid_request", body.message, origin);
    }
    const parsed = checkoutSchema.safeParse(body.value);
    if (!parsed.success) {
        return apiError(400, "invalid_request", "Enter a valid email address.", origin);
    }
    const key = paystackKey(env);
    const db = env.EDITORIAL_DB;
    const site = String(env.SITE_URL || "").replace(/\/+$/, "");
    if (!key || !db || !downloadSecret(env) || !env.LIBRARY_FILES || !/^https?:\/\//.test(site)) {
        return apiError(503, "checkout_unavailable", "Online payment is not available right now. Please try again shortly.", origin);
    }
    const product = await productFor(env, parsed.data.slug);
    if (!product.ok) {
        return product.reason === "catalogue_unavailable"
            ? apiError(503, "checkout_unavailable", "Online payment is not available right now. Please try again shortly.", origin)
            : apiError(404, "not_for_sale", "This publication cannot be bought online.", origin);
    }

    const reference = newReference();
    const email = parsed.data.email.toLowerCase();
    await db.prepare(
        "INSERT INTO library_orders (reference, slug, title, email, amount_cents, currency, status, created_at) VALUES (?, ?, ?, ?, ?, 'ZAR', 'pending', ?)"
    ).bind(reference, product.slug, product.title, email, product.amountCents, new Date().toISOString()).run();

    let initialized;
    try {
        initialized = await paystack("/transaction/initialize", key, {
            method: "POST",
            body: JSON.stringify({
                email,
                amount: product.amountCents,
                currency: "ZAR",
                reference,
                callback_url: `${site}/library/checkout/?reference=${reference}`,
                metadata: { slug: product.slug, title: product.title }
            })
        });
    } catch (error) {
        console.error("Paystack initialize failed", errorName(error));
        initialized = { ok: false, status: 0, body: null };
    }
    const url = initialized.body && initialized.body.data && initialized.body.data.authorization_url;
    if (!initialized.ok || typeof url !== "string" || !/^https:\/\/([a-z0-9-]+\.)*paystack\.(com|co)\//.test(url)) {
        await db.prepare("UPDATE library_orders SET status = 'failed' WHERE reference = ?").bind(reference).run();
        return apiError(502, "checkout_failed", "We could not start the payment. Please try again.", origin);
    }
    return jsonResponse({ authorizationUrl: url, reference, amount: rand(product.amountCents) }, 200, origin);
}

/**
 * @param {Request} request
 * @param {Env} env
 * @param {string} origin
 * @param {Helpers} helpers
 */
async function handleConfirm(request, env, origin, helpers) {
    const { jsonResponse, apiError } = helpers;
    const body = await helpers.readJsonBody(request, MAX_SHOP_BODY_BYTES);
    if (!body.ok) {
        return apiError(body.status, "invalid_request", body.message, origin);
    }
    const parsed = confirmSchema.safeParse(body.value);
    if (!parsed.success) {
        return apiError(400, "invalid_request", "This order reference is not valid.", origin);
    }
    const apiOrigin = new URL(request.url).origin;
    const result = await confirmOrder(env, parsed.data.reference, apiOrigin, helpers);
    if (result.state === "not_found") {
        return apiError(404, "order_not_found", "We could not find this order.", origin);
    }
    if (result.state === "unavailable") {
        return apiError(503, "confirm_unavailable", "We could not check your payment just now. Please refresh in a minute.", origin);
    }
    const order = result.order;
    /** @type {Record<string, unknown>} */
    const payload = { status: result.state, reference: parsed.data.reference, title: order.title, amount: rand(order.amount_cents) };
    if (result.state === "paid") {
        payload.downloadUrl = await downloadURL(apiOrigin, env, order.reference);
        payload.expiresOn = downloadExpiry(order.paid_at).slice(0, 10);
        payload.downloadLimit = DOWNLOAD_LIMIT;
        payload.emailedTo = order.buyer_emailed_at ? order.email : null;
    }
    return jsonResponse(payload, 200, origin);
}

/**
 * Paystack's notification. Its contents only tell us which reference to
 * check; confirmOrder asks Paystack's verify API before anything is paid.
 * @param {Request} request
 * @param {Env} env
 * @param {Helpers} helpers
 */
async function handleWebhook(request, env, helpers) {
    const key = paystackKey(env);
    if (!key) {
        return new Response(null, { status: 503 });
    }
    const raw = await request.text();
    if (raw.length > 64 * 1024) {
        return new Response(null, { status: 413 });
    }
    // The classic signature: HMAC-SHA512 of the raw body with the secret key.
    const signature = String(request.headers.get("x-paystack-signature") || "").toLowerCase();
    if (signature && !sameString(signature, toHex(await hmac(key, raw, "SHA-512")))) {
        return new Response(null, { status: 401 });
    }
    let event;
    try {
        event = JSON.parse(raw);
    } catch {
        return new Response(null, { status: 400 });
    }
    const reference = event && event.data && event.data.reference;
    if (event && event.event === "charge.success" && typeof reference === "string" && REFERENCE.test(reference)) {
        await confirmOrder(env, reference, new URL(request.url).origin, helpers);
    }
    return new Response(null, { status: 200 });
}

/** @param {string} message @param {number} status */
function textPage(message, status) {
    return new Response(`${message}\n`, {
        status,
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer"
        }
    });
}

/**
 * @param {Request} request
 * @param {Env} env
 */
async function handleDownload(request, env) {
    const url = new URL(request.url);
    const reference = String(url.searchParams.get("reference") || "");
    const token = String(url.searchParams.get("token") || "");
    const db = env.EDITORIAL_DB;
    if (!db || !env.LIBRARY_FILES || !downloadSecret(env)) {
        return textPage("Downloads are not available right now. Please try again shortly.", 503);
    }
    if (!REFERENCE.test(reference) || !sameString(token, await downloadToken(env, reference))) {
        return textPage("This download link is not valid. Use the Download button on your order page.", 403);
    }
    const order = await db.prepare("SELECT * FROM library_orders WHERE reference = ?").bind(reference).first();
    if (!order || order.status !== "paid" || !order.paid_at) {
        return textPage("This order is not paid yet.", 403);
    }
    if (Date.now() > Date.parse(downloadExpiry(String(order.paid_at)))) {
        return textPage("This download link has expired. Contact Mantech Media with your order reference for a new one.", 410);
    }
    const claimed = await db.prepare(
        "UPDATE library_orders SET downloads = downloads + 1 WHERE reference = ? AND downloads < ?"
    ).bind(reference, DOWNLOAD_LIMIT).run();
    if (claimed.meta.changes !== 1) {
        return textPage("This link has reached its download limit. Contact Mantech Media with your order reference.", 429);
    }
    const object = await env.LIBRARY_FILES.get(`${order.slug}.pdf`);
    if (!object) {
        await db.prepare("UPDATE library_orders SET downloads = downloads - 1 WHERE reference = ?").bind(reference).run();
        console.error("Library PDF missing from R2", order.slug);
        return textPage("Your PDF is temporarily unavailable. Please try again in a few minutes.", 503);
    }
    return new Response(object.body, {
        status: 200,
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${order.slug}-mantech-media.pdf"`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "X-Robots-Tag": "noindex"
        }
    });
}

/**
 * Routes that need no Origin header: Paystack's webhook and the download link.
 * @param {Request} request
 * @param {Env} env
 * @param {Helpers} helpers
 * @returns {Promise<Response> | null}
 */
export function handleShopPublic(request, env, helpers) {
    const path = new URL(request.url).pathname;
    if (path === "/api/shop/paystack-webhook" && request.method === "POST") {
        return handleWebhook(request, env, helpers);
    }
    if (path === "/api/shop/download" && request.method === "GET") {
        return handleDownload(request, env);
    }
    return null;
}

/**
 * Browser routes (checked for an allowed Origin by the caller).
 * @param {Request} request
 * @param {Env} env
 * @param {string} origin
 * @param {Helpers} helpers
 */
export function handleShop(request, env, origin, helpers) {
    const path = new URL(request.url).pathname;
    if (request.method !== "POST") {
        return Promise.resolve(helpers.apiError(405, "method_not_allowed", "Use POST for this API route.", origin, { Allow: "POST, OPTIONS" }));
    }
    if (path === "/api/shop/checkout") {
        return handleCheckout(request, env, origin, helpers);
    }
    if (path === "/api/shop/confirm") {
        return handleConfirm(request, env, origin, helpers);
    }
    return Promise.resolve(helpers.apiError(404, "not_found", "This API route does not exist."));
}

export const SHOP_PATHS = new Set(["/api/shop/checkout", "/api/shop/confirm"]);
export const SHOP_PUBLIC_PATHS = new Set(["/api/shop/paystack-webhook", "/api/shop/download"]);
