// Tests for the Mantech Media Library: node --test tests/
//
// The lifecycle tests copy the site into a temporary folder and run the real
// CLI and build there, so the repository itself is never modified.

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const core = require("../scripts/library-core.js");
const fixtures = require("../scripts/library-fixtures.js");

// ----------------------------------------------------------
// Helpers
// ----------------------------------------------------------

const SKIP = new Set([".git", "node_modules", "cloudflare-api", "_preview", "_docs", "tests"]);

function copySite() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mantech-library-"));
    for (const entry of fs.readdirSync(ROOT)) {
        if (SKIP.has(entry)) { continue; }
        fs.cpSync(path.join(ROOT, entry), path.join(dir, entry), { recursive: true });
    }
    fs.rmSync(path.join(dir, "_editorial", "library"), { recursive: true, force: true });
    fs.rmSync(path.join(dir, "assets", "library"), { recursive: true, force: true });
    // Start every test from an empty Library, whatever the real site has published,
    // keeping the real categories and homepage wording.
    const real = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "library.json"), "utf8"));
    real.publications = [];
    real.homepage = Object.assign({}, real.homepage, { featured: null, fallback: "newest" });
    fs.writeFileSync(path.join(dir, "data", "library.json"), `${JSON.stringify(real, null, 2)}\n`);
    return dir;
}

function run(dir, script, args, expectFailure) {
    const result = spawnSync(process.execPath, [path.join(dir, script), ...args], { cwd: dir, encoding: "utf8" });
    if (!expectFailure && result.status !== 0) {
        throw new Error(`${script} ${args.join(" ")} failed:\n${result.stdout}\n${result.stderr}`);
    }
    return result;
}

function cli(dir, ...args) { return run(dir, "scripts/library.js", args); }
function cliFails(dir, ...args) { return run(dir, "scripts/library.js", args, true); }
function build(dir) { return run(dir, "scripts/build-site.js", []); }
function read(dir, file) { return fs.readFileSync(path.join(dir, file), "utf8"); }
function exists(dir, file) { return fs.existsSync(path.join(dir, file)); }

function writeInputs(dir) {
    const inputs = path.join(dir, "..", `${path.basename(dir)}-inputs`);
    fs.mkdirSync(inputs, { recursive: true });
    fs.writeFileSync(path.join(inputs, "guide.pdf"), fixtures.makePdf([
        { heading: "One", lines: ["a"] }, { heading: "Two", lines: ["b"] }, { heading: "Three", lines: ["c"] }
    ]));
    fs.writeFileSync(path.join(inputs, "page.png"), fixtures.makePagePng({ width: 300 }));
    fs.copyFileSync(path.join(ROOT, "assets", "images", "og-image.jpg"), path.join(inputs, "cover.jpg"));
    fs.writeFileSync(path.join(inputs, "fake.pdf"), "this is not a pdf");
    return inputs;
}

function fillDraft(dir, slug, extra) {
    const file = path.join(dir, "_editorial", "library", slug, "publication.json");
    const record = JSON.parse(fs.readFileSync(file, "utf8"));
    Object.assign(record, {
        summary: "A short test summary.",
        description: ["First paragraph.", "Second paragraph."],
        learn: ["One thing", "Another thing"],
        tableOfContents: [{ title: "Start", page: 1 }, { title: "Finish", page: 3 }],
        keywords: ["testing"]
    }, extra || {});
    fs.writeFileSync(file, JSON.stringify(record, null, 2));
}

// ----------------------------------------------------------
// Core rules
// ----------------------------------------------------------

test("formatPrice shows the configured price in rand", () => {
    assert.equal(core.formatPrice({ price: { amount: 0 } }), "R0.00");
    assert.equal(core.formatPrice({ price: { amount: 149 } }), "R149.00");
    assert.equal(core.formatPrice({ price: { amount: 1299.5 } }), "R1,299.50");
    assert.equal(core.isFree({ price: { amount: 0 } }), true);
    assert.equal(core.isFree({ price: { amount: 10 } }), false);
});

test("files are identified by content, and PDF pages are counted", () => {
    const pdf = fixtures.makePdf([{ heading: "a" }, { heading: "b" }, { heading: "c" }, { heading: "d" }]);
    assert.equal(core.sniff(pdf), "pdf");
    assert.deepEqual(core.pdfInfo(pdf), { pages: 4, encrypted: false, complete: true });
    const png = fixtures.makePagePng({ width: 200 });
    assert.equal(core.sniff(png), "png");
    assert.deepEqual(core.imageSize(png), { width: 200, height: 283 });
    const jpg = fs.readFileSync(path.join(ROOT, "assets", "images", "og-image.jpg"));
    assert.equal(core.sniff(jpg), "jpeg");
    assert.ok(core.imageSize(jpg).width > 0);
    assert.equal(core.sniff(Buffer.from("hello")), null);
});

test("homepage publication: featured, newest fallback, or hidden", () => {
    const a = { slug: "a", title: "A", publishedOn: "2026-01-01" };
    const b = { slug: "b", title: "B", publishedOn: "2026-02-01" };
    const catalogue = (homepage, publications) => ({ homepage, categories: [], publications });
    assert.equal(core.homepagePublication(catalogue({ featured: "a", fallback: "newest" }, [a, b])).publication.slug, "a");
    assert.equal(core.homepagePublication(catalogue({ featured: null, fallback: "newest" }, [a, b])).publication.slug, "b");
    assert.equal(core.homepagePublication(catalogue({ featured: null, fallback: "newest" }, [a, b])).reason, "newest");
    assert.equal(core.homepagePublication(catalogue({ featured: null, fallback: "hide" }, [a, b])), null);
    assert.equal(core.homepagePublication(catalogue({ featured: "gone", fallback: "hide" }, [a, b])), null);
    assert.equal(core.homepagePublication(catalogue({ featured: null, fallback: "newest" }, [])), null);
});

test("validation refuses unsafe or invented records", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "mantech-validate-"));
    const base = {
        slug: "x", title: "X", author: "Mantech Media", publisher: "Mantech Media", summary: "S",
        description: ["D"], category: "guides", format: "PDF", price: { amount: 0, currency: "ZAR" },
        file: { name: "x.pdf", bytes: 0, pages: 1 }
    };
    const check = (record, options) => core.validatePublication(record, Object.assign({ folder, categories: new Set(["guides"]) }, options)).errors.join("\n");

    assert.match(check(base), /"x\.pdf" is missing/);
    assert.match(check({ ...base, price: { amount: 99, currency: "ZAR" } }), /paid publications must not include the full PDF/);
    assert.match(check({ ...base, price: { amount: 99, currency: "ZAR", compareAt: 199 } }), /"compareAt" is not supported/);
    assert.match(check({ ...base, price: { amount: -1, currency: "ZAR" } }), /price\.amount/);
    assert.match(check({ ...base, slug: "Bad Slug" }), /slug must be/);
    assert.match(check({ ...base, category: "nope" }), /category "nope"/);
    assert.match(check(base, { requireApproval: true }), /approval record/);
    assert.match(check({ ...base, purchaseUrl: "https://example.com" }), /purchaseUrl is only for paid/);
    assert.match(check({ ...base, orderEmail: "orders@example.com" }), /orderEmail is only for paid/);
    assert.match(check({ ...base, price: { amount: 80, currency: "ZAR" }, file: {}, orderEmail: "not an email" }), /orderEmail must be/);
    assert.doesNotMatch(check({ ...base, price: { amount: 80, currency: "ZAR" }, file: {}, orderEmail: "orders@example.com" }), /orderEmail/);

    fs.writeFileSync(path.join(folder, "x.pdf"), "not a pdf at all");
    assert.match(check(base), /is not a PDF file/);
    fs.writeFileSync(path.join(folder, "x.pdf"), fixtures.makePdf([{ heading: "a" }]).toString("latin1").replace("/Root", "/Encrypt 9 0 R /Root"), "latin1");
    assert.match(check(base), /encrypted/);
});

// ----------------------------------------------------------
// Lifecycle: draft → publish → feature → unpublish
// ----------------------------------------------------------

test("the empty Library builds an unlinked, noindex holding page and leaves the homepage alone", () => {
    const dir = copySite();
    build(dir);
    const index = read(dir, "library/index.html");
    assert.match(index, /noindex, follow/);
    assert.match(index, /Our first publication is on its way/);
    assert.doesNotMatch(read(dir, "index.html"), /book-promo|library-feature|library-strip|Discover our books|href="\/library\/"/);
    assert.doesNotMatch(read(dir, "sitemap.xml"), /\/library\//);
    assert.doesNotMatch(read(dir, "pages/about.html"), /href="\/library\/"/);
    assert.doesNotMatch(read(dir, "pages/about.html"), /bookDropup|mobile-shop-link/);
});

test("a publication goes from draft to published, featured and back", () => {
    const dir = copySite();
    const inputs = writeInputs(dir);

    cli(dir, "new", "from-idea-to-inbox", "--title", "From Idea to Inbox", "--subtitle", "A test subtitle");
    assert.ok(exists(dir, "_editorial/library/from-idea-to-inbox/publication.json"));

    // File validation happens on attach.
    assert.match(cliFails(dir, "attach", "from-idea-to-inbox", "--pdf", path.join(inputs, "fake.pdf")).stderr, /not a PDF/);
    assert.match(cliFails(dir, "attach", "from-idea-to-inbox", "--cover", path.join(inputs, "guide.pdf")).stderr, /Images must be|JPEG, PNG or WebP/);

    cli(dir, "attach", "from-idea-to-inbox", "--pdf", path.join(inputs, "guide.pdf"));
    cli(dir, "attach", "from-idea-to-inbox", "--cover", path.join(inputs, "cover.jpg"), "--alt", "Test cover");
    cli(dir, "attach", "from-idea-to-inbox", "--sample", path.join(inputs, "page.png"), "--alt", "Sample one", "--caption", "First page");
    const draft = JSON.parse(read(dir, "_editorial/library/from-idea-to-inbox/publication.json"));
    assert.equal(draft.file.pages, 3);
    assert.equal(draft.cover.file, "cover.jpg");
    assert.equal(draft.sample.pages.length, 1);

    // Not ready yet: summary and description are empty.
    assert.notEqual(spawnSync(process.execPath, [path.join(dir, "scripts/library.js"), "check", "from-idea-to-inbox"], { cwd: dir }).status, 0);
    fillDraft(dir, "from-idea-to-inbox");
    cli(dir, "check", "from-idea-to-inbox");

    // Drafts are never built or public.
    build(dir);
    assert.ok(!exists(dir, "library/from-idea-to-inbox/index.html"));
    assert.ok(!exists(dir, "assets/library/from-idea-to-inbox"));

    // Publishing needs a named approver.
    assert.match(cliFails(dir, "publish", "from-idea-to-inbox").stderr, /--approved-by/);
    cli(dir, "publish", "from-idea-to-inbox", "--approved-by", "Test Editor");
    assert.ok(exists(dir, "assets/library/from-idea-to-inbox/from-idea-to-inbox.pdf"));
    assert.ok(!exists(dir, "_editorial/library/from-idea-to-inbox"));
    const catalogue = core.loadCatalogue(dir);
    assert.equal(catalogue.publications[0].approval.approvedBy, "Test Editor");
    run(dir, "validate-articles.js", []);

    build(dir);
    const page = read(dir, "library/from-idea-to-inbox/index.html");
    assert.match(page, /<title>From Idea to Inbox: A test subtitle — Mantech Media Library<\/title>/);
    assert.match(page, /<link rel="canonical" href="https:\/\/www\.mant3chmedia\.co\.za\/library\/from-idea-to-inbox\/">/);
    assert.match(page, /property="og:type" content="book"/);
    assert.match(page, /property="og:image" content="https:\/\/www\.mant3chmedia\.co\.za\/assets\/library\/from-idea-to-inbox\/cover\.jpg"/);
    assert.match(page, /"@type": "Book"/);
    assert.match(page, /"price": "0\.00"/);
    assert.match(page, /Free digital edition/);
    assert.match(page, /R0\.00/);
    assert.match(page, /href="\/assets\/library\/from-idea-to-inbox\/from-idea-to-inbox\.pdf" download=/);
    assert.match(page, /href="\/library\/from-idea-to-inbox\/read\/"/);
    assert.match(page, /linkedin\.com\/sharing\/share-offsite\/\?url=https%3A%2F%2Fwww\.mant3chmedia\.co\.za%2Flibrary%2Ffrom-idea-to-inbox%2F/);
    assert.match(page, /Table of contents/);
    assert.match(page, /Sample pages/);
    assert.match(page, /frame-src &#39;none&#39;/);

    const reader = read(dir, "library/from-idea-to-inbox/read/index.html");
    assert.match(reader, /noindex, follow/);
    assert.match(reader, /frame-src &#39;self&#39;/);
    assert.match(reader, /canonical" href="https:\/\/www\.mant3chmedia\.co\.za\/library\/from-idea-to-inbox\/"/);

    const home = read(dir, "index.html");
    // One book promotion, directly after the lead story. Its buttons go to the
    // publication page; nothing on the homepage starts a purchase.
    assert.equal(home.split('class="book-promo"').length, 2, "exactly one book promotion");
    assert.ok(home.indexOf('class="book-promo"') > home.indexOf('id="featuredStory"'), "the promotion follows the lead story");
    assert.ok(home.indexOf('class="book-promo"') < home.indexOf("watchHeading"), "and comes before the next section");
    assert.match(home, /<section class="book-promo"[\s\S]*?New guide<span class="book-promo-wide"> from the Mantech Media Library[\s\S]*?<h2 id="bookPromoHeading"><a href="\/library\/from-idea-to-inbox\/">From Idea to Inbox<\/a><\/h2>[\s\S]*?A test subtitle[\s\S]*?<strong>Free<\/strong> digital edition[\s\S]*?<a class="book-promo-button" href="\/library\/from-idea-to-inbox\/">Get it free<\/a>[\s\S]*?href="\/library\/from-idea-to-inbox\/read\/">Read the free sample[\s\S]*?href="\/library\/">Browse the Library/);
    assert.doesNotMatch(home, /class="library-strip"|class="library-feature"|Knowledge should be accessible/);
    // "Shop" takes Studio's place in the menus; Studio stays in the footer.
    assert.match(home, /<a href="\/library\/" class="nav-shop-link nav-library-link">Shop<\/a>/);
    assert.doesNotMatch(home, /nav-studio-link/);
    assert.match(home, /<div class="mobile-navigation-footer">[\s\S]*?<a href="\/library\/">Shop<\/a>/);
    assert.match(home, /<div class="footer-links">[\s\S]*?href="\/pages\/studio\.html">Studio</);
    // The mobile menu's Shop item, right under Home, goes to the newest book.
    assert.match(home, /<a href="\/">Home<\/a>\s*<a href="\/library\/from-idea-to-inbox\/" class="mobile-shop-link">[\s\S]*?Shop<\/span><span class="mobile-shop-note">New book: From Idea to Inbox · Free<\/span>/);
    // The drop-up advert: on news pages (homepage, articles, sections and hand-written pages), once each,
    // hidden until main.js runs. The Library's own pages don't carry it.
    // A real story page, not one of the forwarding pages that only redirect an old address.
    const article = "articles/" + fs.readdirSync(path.join(dir, "articles")).find((name) => exists(dir, `articles/${name}/index.html`) && !/http-equiv="refresh"/.test(read(dir, `articles/${name}/index.html`))) + "/index.html";
    const section = "category/" + fs.readdirSync(path.join(dir, "category")).find((name) => exists(dir, `category/${name}/index.html`)) + "/index.html";
    for (const page of ["index.html", "pages/about.html", article, section]) {
        const html = read(dir, page);
        assert.equal(html.split('id="bookDropup"').length, 2, page);
        assert.match(html, /<aside class="book-dropup" id="bookDropup" data-dropup="from-idea-to-inbox"[^>]*hidden>[\s\S]*?href="\/library\/from-idea-to-inbox\/">Download free</, page);
        if (page !== "index.html") { assert.doesNotMatch(html, /class="book-promo"/, page); }
    }
    assert.doesNotMatch(read(dir, "library/index.html"), /bookDropup/);
    // Storefront: a card with a direct free download, and the shop controls.
    const store = read(dir, "library/index.html");
    assert.match(store, /class="product-card" data-library-item/);
    assert.match(store, /class="product-action" href="\/assets\/library\/from-idea-to-inbox\/from-idea-to-inbox\.pdf" download=/);
    assert.match(store, /data-library-search hidden/);
    assert.match(read(dir, "pages/about.html"), /href="\/library\/"/);
    assert.match(read(dir, "sitemap.xml"), /library\/from-idea-to-inbox\//);
    assert.doesNotMatch(read(dir, "library/index.html"), /noindex/);

    // Feature, then hide, then restore.
    cli(dir, "feature", "from-idea-to-inbox");
    build(dir);
    assert.equal(read(dir, "index.html").split('class="book-promo"').length, 2);
    cli(dir, "feature", "--none");
    cli(dir, "feature", "--fallback", "hide");
    build(dir);
    assert.doesNotMatch(read(dir, "index.html"), /book-promo/);
    assert.match(read(dir, "index.html"), /nav-library-link/, "the Library stays in the navigation");
    cli(dir, "feature", "--fallback", "newest");
    assert.match(cliFails(dir, "feature", "not-published").stderr, /not published/);

    // Unpublish: the files go back to the private draft folder and the pages disappear.
    cli(dir, "feature", "from-idea-to-inbox");
    cli(dir, "unpublish", "from-idea-to-inbox");
    assert.equal(core.loadCatalogue(dir).homepage.featured, null);
    assert.ok(exists(dir, "_editorial/library/from-idea-to-inbox/from-idea-to-inbox.pdf"));
    assert.ok(!exists(dir, "assets/library/from-idea-to-inbox"));
    const redraft = JSON.parse(read(dir, "_editorial/library/from-idea-to-inbox/publication.json"));
    assert.equal(redraft.approval, undefined, "a republish needs a fresh approval");
    build(dir);
    assert.ok(!exists(dir, "library/from-idea-to-inbox"));
    assert.doesNotMatch(read(dir, "index.html"), /book-promo|nav-library-link/);
    assert.match(read(dir, "index.html"), /class="nav-shop-link nav-studio-link">Studio</, "Studio returns while the Library is empty");
});

test("the build refuses a tampered catalogue and publishes nothing from it", () => {
    const dir = copySite();
    const inputs = writeInputs(dir);
    cli(dir, "new", "kit", "--title", "Kit", "--category", "resources");
    cli(dir, "attach", "kit", "--pdf", path.join(inputs, "guide.pdf"));
    fillDraft(dir, "kit");
    cli(dir, "publish", "kit", "--approved-by", "Test Editor");

    // A missing PDF fails validation and the build.
    fs.rmSync(path.join(dir, "assets", "library", "kit", "kit.pdf"));
    assert.notEqual(run(dir, "validate-articles.js", [], true).status, 0);
    const failed = run(dir, "scripts/build-site.js", [], true);
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /"kit\.pdf" is missing/);
    assert.ok(!exists(dir, "library/kit/index.html"));

    // Hand-removing the approval is caught too.
    const catalogue = core.loadCatalogue(dir);
    fs.writeFileSync(path.join(dir, "assets", "library", "kit", "kit.pdf"), fs.readFileSync(path.join(inputs, "guide.pdf")));
    delete catalogue.publications[0].approval;
    core.saveCatalogue(dir, catalogue);
    assert.match(run(dir, "scripts/build-site.js", [], true).stderr, /approval record/);

    // Stray public files that belong to no publication are refused.
    catalogue.publications = [];
    core.saveCatalogue(dir, catalogue);
    assert.match(run(dir, "scripts/build-site.js", [], true).stderr, /assets\/library\/kit\/ is public but is not a published publication/);
});

test("a paid publication shows its price, offers only a sample and never the full PDF", () => {
    const dir = copySite();
    const inputs = writeInputs(dir);
    cli(dir, "new", "paid-report", "--title", "Paid Report", "--category", "reports", "--price", "149");
    // Attaching the full PDF to a paid draft is allowed locally but blocks publishing.
    cli(dir, "attach", "paid-report", "--pdf", path.join(inputs, "guide.pdf"));
    fillDraft(dir, "paid-report");
    assert.match(cliFails(dir, "publish", "paid-report", "--approved-by", "Test Editor").stdout, /paid publications must not include the full PDF/);

    const file = path.join(dir, "_editorial", "library", "paid-report", "publication.json");
    const record = JSON.parse(fs.readFileSync(file, "utf8"));
    record.file = { name: "", bytes: 0, pages: 40 };
    fs.writeFileSync(file, JSON.stringify(record));
    fs.rmSync(path.join(dir, "_editorial", "library", "paid-report", "paid-report.pdf"), { force: true });
    cli(dir, "attach", "paid-report", "--sample-pdf", path.join(inputs, "guide.pdf"));
    cli(dir, "publish", "paid-report", "--approved-by", "Test Editor");
    build(dir);

    const page = read(dir, "library/paid-report/index.html");
    assert.match(page, /R149\.00/);
    assert.doesNotMatch(page, /Free digital edition/);
    assert.doesNotMatch(page, /download=/);
    assert.match(page, /Read the sample/);
    assert.match(page, /Online purchasing is not available yet/);
    assert.doesNotMatch(page, /"offers"/, "no Offer is claimed while it cannot be bought");
    assert.match(read(dir, "library/paid-report/read/index.html"), /paid-report-sample\.pdf/);
    assert.ok(!exists(dir, "assets/library/paid-report/paid-report.pdf"));
});

test("the real repository's Library catalogue is valid", () => {
    const result = core.validateCatalogue(core.loadCatalogue(ROOT), { root: ROOT });
    assert.deepEqual(result.errors, []);
    assert.ok(execFileSync(process.execPath, [path.join(ROOT, "scripts", "library.js"), "validate"], { encoding: "utf8" }).includes("Library: OK."));
});

test("a paid edition can be ordered by email, with a downloadable sample and no full PDF", () => {
    const link = core.purchaseLink({ title: "Grow Your Letter", price: { amount: 80, currency: "ZAR" }, orderEmail: "orders@example.com" });
    assert.equal(link.kind, "email");
    assert.match(link.href, /^mailto:orders@example\.com\?subject=Order%3A%20Grow%20Your%20Letter%20\(R80\.00\)&body=/);
    assert.equal(core.purchaseLink({ title: "Free", price: { amount: 0, currency: "ZAR" }, orderEmail: "orders@example.com" }), null);
    assert.equal(core.purchaseLink({ title: "Paid", price: { amount: 80, currency: "ZAR" } }), null);
    assert.equal(core.purchaseLink({ title: "Paid", price: { amount: 80, currency: "ZAR" }, purchaseUrl: "https://shop.example", orderEmail: "orders@example.com" }).kind, "checkout");
});

test("a launch price runs until its real end date, then the stated price applies", () => {
    const book = { title: "Book", price: { amount: 80, currency: "ZAR" }, launchOffer: { endsOn: "2027-03-09", priceAfter: 160 } };
    assert.equal(core.priceAmount(book, "2027-03-09"), 80);
    assert.equal(core.priceAmount(book, "2027-03-10"), 160);
    assert.deepEqual(core.launchOffer(book, "2026-12-09"), { amount: 80, priceAfter: 160, days: null, endsOn: "2027-03-09", startsAfter: "2027-03-10", percentOff: 50 });
    assert.equal(core.launchOffer(book, "2027-03-10"), null);
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "launch-"));
    const base = { slug: "book", status: "draft", title: "Book", author: "A", publisher: "P", summary: "S",
        description: ["D"], category: "guides", format: "PDF", price: { amount: 80, currency: "ZAR" }, file: {} };
    const check = (record) => core.validatePublication(record, { folder, categories: new Set(["guides"]) }).errors.join("\n");
    assert.match(check({ ...base, launchOffer: { endsOn: "soon", priceAfter: 160 } }), /launchOffer\.endsOn/);
    assert.match(check({ ...base, launchOffer: { endsOn: "2027-03-09", priceAfter: 60 } }), /launchOffer\.priceAfter/);
    assert.match(check({ ...base, price: { amount: 0, currency: "ZAR" }, launchOffer: { endsOn: "2027-03-09", priceAfter: 160 } }), /only for paid/);
    assert.doesNotMatch(check({ ...base, launchOffer: { endsOn: "2027-03-09", priceAfter: 160 } }), /launchOffer/);
});

test("a first-week launch offer has no dates while the book is on sale soon", () => {
    const book = { title: "Book", price: { amount: 80, currency: "ZAR" }, launchOffer: { days: 7, priceAfter: 160 } };
    assert.equal(core.priceAmount(book, "2030-01-01"), 80);
    assert.deepEqual(core.launchOffer(book, "2030-01-01"), { amount: 80, priceAfter: 160, days: 7, endsOn: null, startsAfter: null, percentOff: 50 });
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "launch-week-"));
    const base = { slug: "book", status: "draft", title: "Book", author: "A", publisher: "P", summary: "S",
        description: ["D"], category: "guides", format: "PDF", price: { amount: 80, currency: "ZAR" }, file: {} };
    const check = (record) => core.validatePublication(record, { folder, categories: new Set(["guides"]) }).errors.join("\n");
    assert.doesNotMatch(check({ ...base, onSaleSoon: true, launchOffer: { days: 7, priceAfter: 160 } }), /launchOffer/);
    assert.match(check({ ...base, launchOffer: { days: 7, priceAfter: 160 } }), /endsOn is required once the book is on sale.*plus 6 days/);
    assert.match(check({ ...base, onSaleSoon: true, launchOffer: { days: 0, priceAfter: 160 } }), /launchOffer\.days/);
    assert.match(check({ ...base, onSaleSoon: true, launchOffer: { priceAfter: 160 } }), /needs days/);
});

test("Paystack checkout: opt-in per book, live only with the shop API, then pay-and-download", () => {
    const base = { slug: "book", status: "draft", title: "Book", author: "A", publisher: "P", summary: "S",
        description: ["D"], category: "guides", format: "PDF", price: { amount: 80, currency: "ZAR" }, file: {} };
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "checkout-"));
    const check = (record) => core.validatePublication(record, { folder, categories: new Set(["guides"]) }).errors.join("\n");
    assert.match(check({ ...base, checkout: "stripe" }), /checkout must be "paystack"/);
    assert.match(check({ ...base, price: { amount: 0, currency: "ZAR" }, checkout: "paystack" }), /only for paid/);
    assert.doesNotMatch(check({ ...base, checkout: "paystack" }), /checkout/, "no order email is needed");
    assert.match(check({ ...base, slug: "checkout" }), /reserved/);

    const link = core.purchaseLink({ ...base, checkout: "paystack" });
    assert.equal(link.kind, "paystack");
    assert.equal(link.href, "/library/book/");
    assert.equal(link.emailHref, "");

    const dir = copySite();
    const inputs = writeInputs(dir);
    // Start with no shop API configured, whatever the real site has.
    fs.writeFileSync(path.join(dir, "js", "api-config.js"), 'window.MANTECH_API_CONFIG = Object.freeze({ apiBaseUrl: "", clerkPublishableKey: "", turnstileSiteKey: "" });\n');
    cli(dir, "new", "paid-guide", "--title", "Paid Guide", "--category", "guides", "--price", "80");
    fillDraft(dir, "paid-guide", { checkout: "paystack" });
    cli(dir, "attach", "paid-guide", "--sample-pdf", path.join(inputs, "guide.pdf"));
    cli(dir, "publish", "paid-guide", "--approved-by", "Test Editor");
    build(dir);

    // Without the shop API there is nothing to click that cannot work.
    let page = read(dir, "library/paid-guide/index.html");
    assert.doesNotMatch(page, /data-checkout=|Buy for R80\.00|mailto:[^?]/);
    assert.match(page, /Online purchasing is not available yet/);
    assert.match(page, /<script src="\/js\/api-config\.js"><\/script>/);

    const order = read(dir, "library/checkout/index.html");
    assert.match(order, /noindex, nofollow/);
    assert.match(order, /data-checkout-page/);
    assert.doesNotMatch(read(dir, "sitemap.xml"), /library\/checkout/);

    // With the shop API: Buy opens the Paystack checkout, no email ordering anywhere.
    fs.writeFileSync(path.join(dir, "js", "api-config.js"), 'window.MANTECH_API_CONFIG = Object.freeze({ apiBaseUrl: "https://shop-api.example.workers.dev", clerkPublishableKey: "", turnstileSiteKey: "" });\n');
    build(dir);
    page = read(dir, "library/paid-guide/index.html");
    assert.match(page, /href="\/library\/paid-guide\/" data-checkout="paystack" data-slug="paid-guide" data-title="Paid Guide" data-price="R80\.00"/);
    assert.match(page, /Pay securely on Paystack/);
    assert.doesNotMatch(page, /mailto:[^?]|Order by email/);
    assert.match(page, /connect-src[^"]*https:\/\/shop-api\.example\.workers\.dev/);
    assert.match(read(dir, "library/checkout/index.html"), /connect-src[^"]*https:\/\/shop-api\.example\.workers\.dev/);
    assert.match(read(dir, "library/index.html"), /data-checkout="paystack"/, "the shop's cards use the checkout too");
});

test("onSaleSoon pauses buying: no Buy button or checkout, the sample stays", () => {
    const base = { slug: "book", status: "draft", title: "Book", author: "A", publisher: "P", summary: "S",
        description: ["D"], category: "guides", format: "PDF", price: { amount: 80, currency: "ZAR" }, file: {}, checkout: "paystack" };
    assert.equal(core.purchaseLink({ ...base, onSaleSoon: true }), null);
    assert.equal(core.purchaseLink({ ...base, onSaleSoon: false }).kind, "paystack");
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "paused-"));
    const check = (record) => core.validatePublication(record, { folder, categories: new Set(["guides"]) }).errors.join("\n");
    assert.match(check({ ...base, onSaleSoon: "yes" }), /onSaleSoon must be true or false/);

    const dir = copySite();
    const inputs = writeInputs(dir);
    fs.writeFileSync(path.join(dir, "js", "api-config.js"), 'window.MANTECH_API_CONFIG = Object.freeze({ apiBaseUrl: "https://shop-api.example.workers.dev", clerkPublishableKey: "", turnstileSiteKey: "" });\n');
    cli(dir, "new", "paused-book", "--title", "Paused Book", "--category", "guides", "--price", "80");
    fillDraft(dir, "paused-book", { checkout: "paystack", onSaleSoon: true });
    cli(dir, "attach", "paused-book", "--sample-pdf", path.join(inputs, "guide.pdf"));
    cli(dir, "publish", "paused-book", "--approved-by", "Test Editor");
    build(dir);
    const page = read(dir, "library/paused-book/index.html");
    assert.doesNotMatch(page, /data-checkout=|Buy for R80\.00/);
    assert.match(page, /aria-disabled="true">[\s\S]*?On sale soon/);
    assert.match(page, /Download free sample \(PDF\)/);
    assert.doesNotMatch(read(dir, "library/index.html"), /data-checkout=/);
});
