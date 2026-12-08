#!/usr/bin/env node
// ==========================================================
// LIBRARY.JS — manage the Mantech Media Library.
// ==========================================================
//   node scripts/library.js list
//   node scripts/library.js new <slug> --title "Title" [--subtitle "..."]
//        [--category guides] [--price 0] [--author "Mantech Media"]
//   node scripts/library.js attach <slug> --pdf <file>
//   node scripts/library.js attach <slug> --cover <file> --alt "Cover description"
//   node scripts/library.js attach <slug> --sample <image> --alt "..." [--caption "..."]
//   node scripts/library.js attach <slug> --sample-pdf <file>
//   node scripts/library.js attach <slug> --social <image>      (1200x627)
//   node scripts/library.js clear-samples <slug>
//   node scripts/library.js set-pages <slug> <n>
//   node scripts/library.js check <slug>
//   node scripts/library.js publish <slug> --approved-by "Editor name" [--feature]
//   node scripts/library.js unpublish <slug>
//   node scripts/library.js feature <slug>
//   node scripts/library.js feature --none
//   node scripts/library.js feature --fallback newest|hide
//   node scripts/library.js validate
//
// Drafts live in _editorial/library/<slug>/ (private). "publish" moves the
// folder to assets/library/<slug>/ and adds the record to data/library.json;
// "unpublish" moves it back. Rebuild afterwards:
//   node validate-articles.js && node scripts/build-site.js
//
// Publishing is a human editor's decision. AI agents must not run
// "publish", "feature" or "unpublish" without the editor's explicit
// instruction, and must never supply --approved-by themselves (CLAUDE.md).
// ==========================================================

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const core = require("./library-core.js");

const ROOT = core.ROOT;

class UsageError extends Error {}

function parseArgs(argv) {
    const positional = [];
    const flags = {};
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg.startsWith("--")) {
            const key = arg.slice(2);
            const next = argv[i + 1];
            if (next === undefined || next.startsWith("--")) {
                flags[key] = true;
            } else {
                flags[key] = next;
                i += 1;
            }
        } else {
            positional.push(arg);
        }
    }
    return { positional, flags };
}

function today() {
    return new Date().toISOString().slice(0, 10);
}

function requireSlug(slug) {
    if (!slug || !core.SLUG.test(slug)) {
        throw new UsageError("Give a slug: lower-case words joined by hyphens, for example from-idea-to-inbox.");
    }
    return slug;
}

function recordPath(slug) {
    return path.join(core.stagingFolder(ROOT, slug), core.RECORD_FILE);
}

function readDraft(slug) {
    const file = recordPath(slug);
    if (!fs.existsSync(file)) {
        const published = core.loadCatalogue(ROOT).publications.some(function (item) {
            return item.slug === slug;
        });
        throw new UsageError(published
            ? `"${slug}" is published. Unpublish it first (node scripts/library.js unpublish ${slug}), change it, then publish again.`
            : `No draft "${slug}". Create it with: node scripts/library.js new ${slug} --title "..."`);
    }
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeDraft(record) {
    fs.mkdirSync(core.stagingFolder(ROOT, record.slug), { recursive: true });
    fs.writeFileSync(recordPath(record.slug), JSON.stringify(record, null, 2) + "\n");
}

function categorySet() {
    return new Set(core.loadCatalogue(ROOT).categories.map(function (category) {
        return category.slug;
    }));
}

function report(result) {
    result.errors.forEach(function (message) {
        console.log(`  ERROR    ${message}`);
    });
    result.warnings.forEach(function (message) {
        console.log(`  warning  ${message}`);
    });
}

// ----------------------------------------------------------
// Commands
// ----------------------------------------------------------

function list() {
    const catalogue = core.loadCatalogue(ROOT);
    const featured = core.homepagePublication(catalogue);
    console.log("Published (data/library.json):");
    if (catalogue.publications.length === 0) {
        console.log("  none");
    }
    catalogue.publications.forEach(function (item) {
        const star = featured && featured.publication.slug === item.slug ? `  [homepage: ${featured.reason}]` : "";
        console.log(`  ${item.slug}  ${core.formatPrice(item)}  ${item.publishedOn}  ${item.title}${star}`);
    });
    console.log(`Homepage: featured=${catalogue.homepage.featured || "none"}, fallback=${catalogue.homepage.fallback}`);
    console.log("Drafts (_editorial/library/):");
    const drafts = core.loadDrafts(ROOT);
    if (drafts.length === 0) {
        console.log("  none");
    }
    drafts.forEach(function (item) {
        const result = core.validatePublication(item, { folder: core.stagingFolder(ROOT, item.slug), categories: categorySet() });
        console.log(`  ${item.slug}  ${core.formatPrice(item)}  ${result.errors.length ? `${result.errors.length} problem(s)` : "ready to publish"}  ${item.title}`);
    });
}

function create(slug, flags) {
    requireSlug(slug);
    const catalogue = core.loadCatalogue(ROOT);
    if (fs.existsSync(recordPath(slug)) || catalogue.publications.some(function (item) { return item.slug === slug; })) {
        throw new UsageError(`"${slug}" already exists.`);
    }
    if (typeof flags.title !== "string") {
        throw new UsageError('Give a title: --title "..."');
    }
    const category = typeof flags.category === "string" ? flags.category : "guides";
    if (!categorySet().has(category)) {
        throw new UsageError(`Unknown category "${category}". Choose one of: ${[...categorySet()].join(", ")}.`);
    }
    const amount = flags.price === undefined ? 0 : Number(flags.price);
    if (!Number.isFinite(amount) || amount < 0) {
        throw new UsageError("--price must be a number of rand (0 for free).");
    }
    const record = {
        slug,
        status: "draft",
        title: flags.title,
        subtitle: typeof flags.subtitle === "string" ? flags.subtitle : "",
        author: typeof flags.author === "string" ? flags.author : "Mantech Media",
        publisher: "Mantech Media",
        category,
        summary: "",
        description: [],
        learn: [],
        audience: "",
        tableOfContents: [],
        price: { amount, currency: "ZAR" },
        format: "PDF",
        language: "English",
        edition: "First edition",
        isbn: "",
        keywords: [],
        cover: { file: "", alt: "" },
        socialImage: "",
        file: { name: "", bytes: 0, pages: null },
        sample: { pages: [], pdf: "" }
    };
    writeDraft(record);
    console.log(`Created ${path.relative(ROOT, recordPath(slug))}.`);
    console.log("Fill in summary, description, learn, tableOfContents and audience, then attach the files.");
}

function copyInto(slug, source, targetName, kind) {
    const from = path.resolve(String(source));
    if (!fs.existsSync(from) || !fs.statSync(from).isFile()) {
        throw new UsageError(`File not found: ${from}`);
    }
    const folder = core.stagingFolder(ROOT, slug);
    const tmp = path.join(folder, `.incoming-${targetName}`);
    fs.copyFileSync(from, tmp);
    const result = core.inspectFile(tmp, kind);
    // inspectFile checks the name too; the temporary name is not the final one.
    const errors = result.errors.filter(function (message) {
        return !message.includes("file names must be");
    });
    if (errors.length) {
        fs.rmSync(tmp);
        throw new UsageError(errors.join("\n"));
    }
    fs.renameSync(tmp, path.join(folder, targetName));
    result.warnings.forEach(function (message) {
        console.log(`  warning  ${message}`);
    });
    return result.info;
}

function imageName(base, source) {
    const ext = path.extname(String(source)).toLowerCase().replace(".jpeg", ".jpg");
    if (![".jpg", ".png", ".webp"].includes(ext)) {
        throw new UsageError("Images must be .jpg, .png or .webp files.");
    }
    return base + ext;
}

function removeIfReplaced(slug, oldName, newName) {
    if (oldName && oldName !== newName) {
        fs.rmSync(path.join(core.stagingFolder(ROOT, slug), oldName), { force: true });
    }
}

function attach(slug, flags) {
    requireSlug(slug);
    const record = readDraft(slug);
    let done = false;

    if (typeof flags.pdf === "string") {
        const name = `${slug}.pdf`;
        const info = copyInto(slug, flags.pdf, name, "pdf");
        removeIfReplaced(slug, record.file && record.file.name, name);
        record.file = { name, bytes: info.bytes, pages: info.pages || null };
        console.log(`PDF attached: ${core.formatBytes(info.bytes)}, ${info.pages ? `${info.pages} pages` : "page count not readable: run set-pages"}.`);
        done = true;
    }
    if (typeof flags.cover === "string") {
        const name = imageName("cover", flags.cover);
        const info = copyInto(slug, flags.cover, name, "image");
        removeIfReplaced(slug, record.cover && record.cover.file, name);
        record.cover = { file: name, alt: typeof flags.alt === "string" ? flags.alt : (record.cover && record.cover.alt) || "" };
        console.log(`Cover attached${info.size ? ` (${info.size.width}x${info.size.height})` : ""}.${record.cover.alt ? "" : ' Add a description with --alt "..." or in publication.json.'}`);
        done = true;
    }
    if (typeof flags.social === "string") {
        const name = imageName("social", flags.social);
        const info = copyInto(slug, flags.social, name, "image");
        removeIfReplaced(slug, record.socialImage, name);
        record.socialImage = name;
        console.log(`Social image attached${info.size ? ` (${info.size.width}x${info.size.height})` : ""}.`);
        done = true;
    }
    if (typeof flags.sample === "string") {
        record.sample = record.sample || { pages: [], pdf: "" };
        record.sample.pages = record.sample.pages || [];
        const name = imageName(`sample-${String(record.sample.pages.length + 1).padStart(2, "0")}`, flags.sample);
        copyInto(slug, flags.sample, name, "image");
        record.sample.pages.push({
            file: name,
            alt: typeof flags.alt === "string" ? flags.alt : "",
            caption: typeof flags.caption === "string" ? flags.caption : ""
        });
        console.log(`Sample page ${record.sample.pages.length} attached.${typeof flags.alt === "string" ? "" : ' Add a description with --alt "...".'}`);
        done = true;
    }
    if (typeof flags["sample-pdf"] === "string") {
        record.sample = record.sample || { pages: [], pdf: "" };
        const name = `${slug}-sample.pdf`;
        copyInto(slug, flags["sample-pdf"], name, "pdf");
        record.sample.pdf = name;
        console.log("Sample PDF attached.");
        done = true;
    }
    if (!done) {
        throw new UsageError("Nothing to attach. Use --pdf, --cover, --sample, --sample-pdf or --social with a file path.");
    }
    writeDraft(record);
}

function clearSamples(slug) {
    requireSlug(slug);
    const record = readDraft(slug);
    const folder = core.stagingFolder(ROOT, slug);
    (record.sample && record.sample.pages || []).forEach(function (page) {
        fs.rmSync(path.join(folder, page.file), { force: true });
    });
    record.sample = Object.assign({}, record.sample, { pages: [] });
    writeDraft(record);
    console.log("Sample pages removed.");
}

function setPages(slug, value) {
    requireSlug(slug);
    const pages = Number(value);
    if (!Number.isInteger(pages) || pages < 1) {
        throw new UsageError("Give the page count as a whole number.");
    }
    const record = readDraft(slug);
    record.file = Object.assign({}, record.file, { pages, pagesSetByHand: true });
    writeDraft(record);
    console.log(`Page count set to ${pages}.`);
}

function check(slug) {
    requireSlug(slug);
    const record = readDraft(slug);
    const result = core.validatePublication(record, {
        folder: core.stagingFolder(ROOT, slug),
        categories: categorySet(),
        updateInfo: true
    });
    writeDraft(record);
    report(result);
    console.log(result.errors.length
        ? `${slug}: ${result.errors.length} problem(s) to fix before it can be published.`
        : `${slug}: ready for the editor's review. Preview it with: node scripts/build-preview.js --serve`);
    return result.errors.length === 0;
}

function publish(slug, flags) {
    requireSlug(slug);
    if (typeof flags["approved-by"] !== "string" || !flags["approved-by"].trim()) {
        throw new UsageError('Publishing needs the approving editor: --approved-by "Editor name".');
    }
    const record = readDraft(slug);
    const catalogue = core.loadCatalogue(ROOT);
    const categories = new Set(catalogue.categories.map(function (category) {
        return category.slug;
    }));
    const target = core.publicFolder(ROOT, slug);
    if (fs.existsSync(target)) {
        throw new UsageError(`${path.relative(ROOT, target)} already exists. Remove it or unpublish "${slug}" first.`);
    }

    const stamp = today();
    if (!record.publishedOn) {
        record.publishedOn = stamp;
    } else {
        record.updatedOn = stamp;
    }
    record.approval = { approvedBy: flags["approved-by"].trim(), approvedAt: new Date().toISOString() };
    delete record.status;

    const result = core.validatePublication(record, {
        folder: core.stagingFolder(ROOT, slug),
        categories,
        requireApproval: true,
        updateInfo: true
    });
    if (result.errors.length) {
        report(result);
        throw new UsageError(`Not published: fix the problems above (node scripts/library.js check ${slug}).`);
    }
    report(result);

    // Move the files (everything except publication.json) to the public folder.
    const staging = core.stagingFolder(ROOT, slug);
    fs.mkdirSync(target, { recursive: true });
    for (const name of fs.readdirSync(staging)) {
        if (name === core.RECORD_FILE || name.startsWith(".")) {
            continue;
        }
        fs.cpSync(path.join(staging, name), path.join(target, name));
    }
    catalogue.publications = catalogue.publications.filter(function (item) {
        return item.slug !== slug;
    });
    catalogue.publications.unshift(record);
    if (flags.feature) {
        catalogue.homepage.featured = slug;
    }
    core.saveCatalogue(ROOT, catalogue);
    fs.rmSync(staging, { recursive: true, force: true });

    console.log(`Published ${slug} (approved by ${record.approval.approvedBy}).${flags.feature ? " It is now the homepage publication." : ""}`);
    console.log("Next: node validate-articles.js && node scripts/build-site.js, review the diff, then commit and deploy.");
}

function unpublish(slug) {
    requireSlug(slug);
    const catalogue = core.loadCatalogue(ROOT);
    const record = catalogue.publications.find(function (item) {
        return item.slug === slug;
    });
    if (!record) {
        throw new UsageError(`"${slug}" is not published.`);
    }
    const staging = core.stagingFolder(ROOT, slug);
    if (fs.existsSync(staging)) {
        throw new UsageError(`${path.relative(ROOT, staging)} already exists; move it aside first.`);
    }
    const source = core.publicFolder(ROOT, slug);
    fs.mkdirSync(staging, { recursive: true });
    if (fs.existsSync(source)) {
        fs.cpSync(source, staging, { recursive: true });
    }
    // The previous approval covered the previous text: a republish needs a new one.
    const draft = Object.assign({}, record, { status: "draft" });
    delete draft.approval;
    writeDraft(draft);
    fs.rmSync(source, { recursive: true, force: true });

    catalogue.publications = catalogue.publications.filter(function (item) {
        return item.slug !== slug;
    });
    const wasFeatured = catalogue.homepage.featured === slug;
    if (wasFeatured) {
        catalogue.homepage.featured = null;
    }
    core.saveCatalogue(ROOT, catalogue);
    console.log(`Unpublished ${slug}; it is a draft again in ${path.relative(ROOT, staging)}.${wasFeatured ? " The homepage feature was cleared." : ""}`);
    console.log("Rebuild: node scripts/build-site.js");
}

function feature(slug, flags) {
    const catalogue = core.loadCatalogue(ROOT);
    if (typeof flags.fallback === "string") {
        if (!["newest", "hide"].includes(flags.fallback)) {
            throw new UsageError('--fallback must be "newest" or "hide".');
        }
        catalogue.homepage.fallback = flags.fallback;
    } else if (flags.none) {
        catalogue.homepage.featured = null;
    } else {
        requireSlug(slug);
        if (!catalogue.publications.some(function (item) { return item.slug === slug; })) {
            throw new UsageError(`"${slug}" is not published; only published publications can be featured.`);
        }
        catalogue.homepage.featured = slug;
    }
    core.saveCatalogue(ROOT, catalogue);
    const shown = core.homepagePublication(catalogue);
    console.log(`Homepage publication: ${shown ? `${shown.publication.slug} (${shown.reason})` : "none (section hidden)"}.`);
    console.log("Rebuild: node scripts/build-site.js");
}

function validate() {
    const result = core.validateCatalogue(core.loadCatalogue(ROOT), { root: ROOT });
    report(result);
    console.log(result.errors.length ? `Library: ${result.errors.length} error(s).` : "Library: OK.");
    return result.errors.length === 0;
}

function main(argv) {
    const { positional, flags } = parseArgs(argv);
    const [command, slug, extra] = positional;
    switch (command) {
        case "list": return list();
        case "new": return create(slug, flags);
        case "attach": return attach(slug, flags);
        case "clear-samples": return clearSamples(slug);
        case "set-pages": return setPages(slug, extra);
        case "check": if (!check(slug)) { process.exitCode = 1; } return undefined;
        case "publish": return publish(slug, flags);
        case "unpublish": return unpublish(slug);
        case "feature": return feature(slug, flags);
        case "validate": if (!validate()) { process.exitCode = 1; } return undefined;
        default:
            console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 33).join("\n"));
            if (command && command !== "help") {
                process.exitCode = 1;
            }
    }
    return undefined;
}

try {
    main(process.argv.slice(2));
} catch (error) {
    if (error instanceof UsageError) {
        console.error(error.message);
        process.exitCode = 1;
    } else {
        throw error;
    }
}
