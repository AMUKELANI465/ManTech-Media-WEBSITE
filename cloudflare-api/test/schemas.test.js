import test from "node:test";
import assert from "node:assert/strict";
import {
    buildDraftRecord,
    draftRequestSchema,
    enquirySchema
} from "../src/schemas.js";

const source = {
    title: "Official product announcement",
    url: "https://example.com/announcement",
    notes: "The company says the product launches in June. The supplied release lists its price and supported devices."
};

test("draft requests require a topic, category, and HTTPS source notes", function () {
    const result = draftRequestSchema.safeParse({
        topic: "What the product launch means for local buyers",
        category: "devices",
        sources: [source]
    });

    assert.equal(result.success, true);
});

test("draft requests reject insecure source URLs", function () {
    const result = draftRequestSchema.safeParse({
        topic: "What the product launch means for local buyers",
        category: "devices",
        sources: [{
            ...source,
            url: "http://example.com/announcement"
        }]
    });

    assert.equal(result.success, false);
});

test("draft requests limit the total supplied source notes", function () {
    const result = draftRequestSchema.safeParse({
        topic: "What the product launch means for local buyers",
        category: "devices",
        sources: Array.from({ length: 4 }, function (_, index) {
            return {
                ...source,
                title: `Source ${index}`,
                notes: "x".repeat(2400)
            };
        })
    });

    assert.equal(result.success, false);
});

test("enquiries reject unknown or missing fields", function () {
    const result = enquirySchema.safeParse({
        companyName: "Example Co",
        contactPerson: "A Reader",
        businessEmail: "reader@example.com",
        advertisingInterest: "Sponsored article",
        campaignDescription: "We would like to discuss a sponsored technology feature.",
        advertisingBudget: "",
        website: "",
        turnstileToken: "test-token",
        extra: "unexpected"
    });

    assert.equal(result.success, false);
});

test("draft records include exact supplied sources and require image completion", function () {
    const record = buildDraftRecord({
        title: "A Product Launch With Questions",
        description: "A product launch brings new choices to local buyers, but key details still need careful review.",
        blocks: [
            { type: "paragraph", text: "A first paragraph with enough detail to serve as a meaningful draft introduction for a reader." },
            { type: "heading", text: "What the announcement says" },
            { type: "paragraph", text: "A second paragraph with enough detail to describe information supplied in the source notes." },
            { type: "paragraph", text: "A third paragraph with enough detail to explain the context without adding unsupported facts." },
            { type: "paragraph", text: "A fourth paragraph with enough detail to identify a caveat for the editorial review." },
            { type: "paragraph", text: "A fifth paragraph with enough detail to conclude the unpublished draft carefully." }
        ],
        editorialChecks: ["Verify the announcement's launch date."]
    }, {
        category: "devices",
        sources: [source]
    }, "2026-10-12");

    assert.equal(record.categoryName, "Devices");
    assert.equal(record.image, "");
    assert.deepEqual(record.content.at(-1), {
        type: "source",
        text: source.title,
        url: source.url
    });
});
