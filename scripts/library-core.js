// ==========================================================
// LIBRARY-CORE.JS — shared rules for the Mantech Media Library.
// ==========================================================
// Used by scripts/build-site.js (rendering), scripts/library.js (the
// management CLI), scripts/build-preview.js and validate-articles.js.
//
// Where things live:
//   data/library.json                 the PUBLISHED catalogue (public)
//   assets/library/<slug>/            files of published publications (public)
//   _editorial/library/<slug>/        drafts: publication.json + files
//                                     (private: GitHub Pages does not publish
//                                     folders whose name starts with "_")
//
// File names in a record (cover.file, file.name, sample.pages[].file,
// sample.pdf, socialImage) are plain names inside the publication's own
// folder, so publishing is a move of the folder, with no path rewrites.
//
// No dependencies, no network access.
// ==========================================================

"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const CATALOGUE_FILE = "data/library.json";
const STAGING_DIR = "_editorial/library";
const PUBLIC_DIR = "assets/library";
const RECORD_FILE = "publication.json";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE_NAME = /^[a-z0-9][a-z0-9._-]*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const MB = 1024 * 1024;
// GitHub refuses files over 100 MB; large PDFs are also slow on mobile data.
const LIMITS = {
    pdfError: 95 * MB,
    pdfWarning: 40 * MB,
    image: 5 * MB
};

const IMAGE_TYPES = { ".jpg": "jpeg", ".jpeg": "jpeg", ".png": "png", ".webp": "webp" };

// ----------------------------------------------------------
// Loading
// ----------------------------------------------------------

function emptyCatalogue() {
    return { homepage: { featured: null, fallback: "newest" }, categories: [], publications: [] };
}

function loadCatalogue(root) {
    const file = path.join(root || ROOT, CATALOGUE_FILE);
    if (!fs.existsSync(file)) {
        return emptyCatalogue();
    }
    const catalogue = JSON.parse(fs.readFileSync(file, "utf8"));
    catalogue.homepage = Object.assign({ featured: null, fallback: "newest" }, catalogue.homepage || {});
    catalogue.categories = Array.isArray(catalogue.categories) ? catalogue.categories : [];
    catalogue.publications = Array.isArray(catalogue.publications) ? catalogue.publications : [];
    return catalogue;
}

function saveCatalogue(root, catalogue) {
    fs.writeFileSync(path.join(root || ROOT, CATALOGUE_FILE), JSON.stringify(catalogue, null, 2) + "\n");
}

function stagingFolder(root, slug) {
    return path.join(root || ROOT, STAGING_DIR, slug);
}

function publicFolder(root, slug) {
    return path.join(root || ROOT, PUBLIC_DIR, slug);
}

function loadDrafts(root) {
    const dir = path.join(root || ROOT, STAGING_DIR);
    if (!fs.existsSync(dir)) {
        return [];
    }
    return fs.readdirSync(dir, { withFileTypes: true })
        .filter(function (entry) {
            return entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, RECORD_FILE));
        })
        .map(function (entry) {
            return JSON.parse(fs.readFileSync(path.join(dir, entry.name, RECORD_FILE), "utf8"));
        });
}

// ----------------------------------------------------------
// Presentation helpers (shared by the build and the CLI)
// ----------------------------------------------------------

// Today's date in South Africa (UTC+2), as YYYY-MM-DD. LIBRARY_TODAY
// overrides it for tests and previews.
function today() {
    return process.env.LIBRARY_TODAY || new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 10);
}

function addDays(isoDate, days) {
    const date = new Date(`${isoDate}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

// A launch price that runs until a real end date, after which the
// publication costs launchOffer.priceAfter. Returns null when there is no
// offer or it has ended. This is a stated future price, never a "was" price.
function launchOffer(publication, on) {
    const offer = publication && publication.launchOffer;
    if (!offer || !Number.isFinite(Number(offer.priceAfter))) {
        return null;
    }
    // No end date yet: the offer runs for the first `days` of sales, which
    // have not started (the book is "On sale soon"), so it is still ahead.
    const dated = ISO_DATE.test(String(offer.endsOn));
    if (!dated && !(Number.isInteger(offer.days) && offer.days > 0)) {
        return null;
    }
    if (dated && (on || today()) > offer.endsOn) {
        return null;
    }
    const amount = basePrice(publication);
    const after = Number(offer.priceAfter);
    return {
        amount,
        priceAfter: after,
        days: Number.isInteger(offer.days) ? offer.days : null,
        endsOn: dated ? offer.endsOn : null,
        startsAfter: dated ? addDays(offer.endsOn, 1) : null,
        percentOff: after > 0 ? Math.round((1 - amount / after) * 100) : 0
    };
}

function basePrice(publication) {
    const amount = publication && publication.price ? Number(publication.price.amount) : 0;
    return Number.isFinite(amount) ? amount : 0;
}

// The price today: the launch price while the offer runs, then priceAfter.
function priceAmount(publication, on) {
    const offer = publication && publication.launchOffer;
    if (offer && ISO_DATE.test(String(offer.endsOn)) && Number.isFinite(Number(offer.priceAfter)) && (on || today()) > offer.endsOn) {
        return Number(offer.priceAfter);
    }
    return basePrice(publication);
}

function formatRand(amount) {
    return "R" + Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function isFree(publication) {
    return priceAmount(publication) === 0;
}

// "R0.00", "R149.00", "R1,299.00"
function formatPrice(publication) {
    return formatRand(priceAmount(publication));
}

function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value >= MB) {
        return `${(value / MB).toFixed(1)} MB`;
    }
    return `${Math.max(1, Math.round(value / 1024))} KB`;
}

function publicationPath(slug) {
    return `/library/${encodeURIComponent(slug)}/`;
}

function readerPath(slug) {
    return `/library/${encodeURIComponent(slug)}/read/`;
}

function fileURL(slug, name) {
    return name ? `/${PUBLIC_DIR}/${encodeURIComponent(slug)}/${encodeURIComponent(name)}` : "";
}

// The PDF a visitor may read online: the full edition when free, otherwise
// only the sample (paid editions are never in this public repository).
function readableFile(publication) {
    if (isFree(publication) && publication.file && publication.file.name) {
        return { name: publication.file.name, kind: "full" };
    }
    if (publication.sample && publication.sample.pdf) {
        return { name: publication.sample.pdf, kind: "sample" };
    }
    return null;
}

const EMAIL = /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}$/i;

// How a paid edition is bought, or null when it is not on sale yet:
// an external checkout (purchaseUrl) wins; otherwise an order by email
// (orderEmail), where the editor replies with payment details and sends
// the PDF once payment has arrived. Free editions are never "bought".
function orderEmailHref(publication) {
    if (!publication.orderEmail) {
        return "";
    }
    const price = formatPrice(publication);
    const subject = `Order: ${publication.title} (${price})`;
    const body = [
        "Hello Mantech Media,",
        "",
        `I would like to buy ${publication.title} (PDF, ${price}).`,
        "",
        "Name:",
        "Email address to send the PDF to:",
        "",
        "Please send me the payment details.",
        "",
        "Thank you."
    ].join("\r\n");
    return `mailto:${publication.orderEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function purchaseLink(publication) {
    // "onSaleSoon": buying is paused (for example while the payment account
    // is being approved). The page shows "On sale soon" instead of Buy.
    if (!publication || isFree(publication) || publication.onSaleSoon === true) {
        return null;
    }
    if (publication.purchaseUrl) {
        return { kind: "checkout", href: publication.purchaseUrl, external: true };
    }
    if (publication.checkout === "paystack") {
        // Paystack checkout (js/library.js + the shop API). The build uses it
        // only when js/api-config.js names the shop API; until then it falls
        // back to emailHref when the book has an orderEmail.
        return {
            kind: "paystack",
            slug: publication.slug,
            title: publication.title,
            price: formatPrice(publication),
            href: publicationPath(publication.slug),
            emailHref: orderEmailHref(publication),
            external: false
        };
    }
    if (publication.orderEmail) {
        return { kind: "email", href: orderEmailHref(publication), external: false };
    }
    return null;
}

function byNewestPublication(a, b) {
    return String(b.publishedOn || "").localeCompare(String(a.publishedOn || "")) || String(a.title).localeCompare(String(b.title));
}

// The publication the homepage shows: the editor's choice when it is
// published, otherwise (fallback "newest") the newest publication, or none.
function homepagePublication(catalogue) {
    const published = [...catalogue.publications].sort(byNewestPublication);
    const featured = catalogue.homepage && catalogue.homepage.featured;
    const chosen = featured && published.find(function (item) {
        return item.slug === featured;
    });
    if (chosen) {
        return { publication: chosen, reason: "featured" };
    }
    if ((catalogue.homepage && catalogue.homepage.fallback) === "hide" || published.length === 0) {
        return null;
    }
    return { publication: published[0], reason: "newest" };
}

// ----------------------------------------------------------
// File inspection (magic bytes, not extensions)
// ----------------------------------------------------------

function sniff(buffer) {
    if (buffer.length >= 5 && buffer.subarray(0, 5).toString("latin1") === "%PDF-") {
        return "pdf";
    }
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return "jpeg";
    }
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "png";
    }
    if (buffer.length >= 12 && buffer.subarray(0, 4).toString("latin1") === "RIFF" && buffer.subarray(8, 12).toString("latin1") === "WEBP") {
        return "webp";
    }
    return null;
}

// Best-effort page count without a PDF library. Page objects are counted
// directly; when they sit in compressed object streams, the largest
// uncompressed "/Type /Pages ... /Count n" is used; otherwise null (the
// editor then enters the page count by hand).
function pdfInfo(buffer) {
    const text = buffer.toString("latin1");
    const pageObjects = (text.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
    let counted = 0;
    const pagesPattern = /\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g;
    let match;
    while ((match = pagesPattern.exec(text)) !== null) {
        counted = Math.max(counted, Number(match[1] || match[2]));
    }
    const tail = text.slice(-2048);
    return {
        pages: pageObjects || counted || null,
        encrypted: /\/Encrypt\b/.test(text),
        complete: /%%EOF\s*$/.test(tail)
    };
}

// Pixel size of a JPEG, PNG or WebP image, or null.
function imageSize(buffer) {
    const type = sniff(buffer);
    try {
        if (type === "png") {
            return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
        }
        if (type === "jpeg") {
            let offset = 2;
            while (offset < buffer.length) {
                if (buffer[offset] !== 0xff) {
                    offset += 1;
                    continue;
                }
                const marker = buffer[offset + 1];
                const length = buffer.readUInt16BE(offset + 2);
                if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
                    return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
                }
                offset += 2 + length;
            }
        }
        if (type === "webp") {
            const chunk = buffer.subarray(12, 16).toString("latin1");
            if (chunk === "VP8X") {
                return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
            }
            if (chunk === "VP8 ") {
                return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
            }
            if (chunk === "VP8L") {
                const bits = buffer.readUInt32LE(21);
                return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
            }
        }
    } catch {
        return null;
    }
    return null;
}

// Checks one file on disk. kind: "pdf" or "image".
function inspectFile(fullPath, kind) {
    const problems = { errors: [], warnings: [], info: {} };
    const name = path.basename(fullPath);
    if (!FILE_NAME.test(name)) {
        problems.errors.push(`"${name}": file names must be lower-case letters, digits, dots, hyphens or underscores.`);
    }
    if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        problems.errors.push(`"${name}" is missing.`);
        return problems;
    }
    const buffer = fs.readFileSync(fullPath);
    const type = sniff(buffer);
    problems.info.bytes = buffer.length;

    if (kind === "pdf") {
        if (path.extname(name).toLowerCase() !== ".pdf" || type !== "pdf") {
            problems.errors.push(`"${name}" is not a PDF file (checked by content, not by name).`);
            return problems;
        }
        if (buffer.length > LIMITS.pdfError) {
            problems.errors.push(`"${name}" is ${formatBytes(buffer.length)}; GitHub refuses files over 100 MB. Compress the PDF.`);
        } else if (buffer.length > LIMITS.pdfWarning) {
            problems.warnings.push(`"${name}" is ${formatBytes(buffer.length)}; consider compressing it for readers on mobile data.`);
        }
        const info = pdfInfo(buffer);
        problems.info.pages = info.pages;
        if (info.encrypted) {
            problems.errors.push(`"${name}" is encrypted or password-protected; browsers cannot open it for readers.`);
        }
        if (!info.complete) {
            problems.warnings.push(`"${name}" does not end with a PDF end-of-file marker; it may be truncated. Open it to check.`);
        }
        return problems;
    }

    const expected = IMAGE_TYPES[path.extname(name).toLowerCase()];
    if (!expected || type !== expected) {
        problems.errors.push(`"${name}" must be a JPEG, PNG or WebP image whose extension matches its content.`);
        return problems;
    }
    if (buffer.length > LIMITS.image) {
        problems.errors.push(`"${name}" is ${formatBytes(buffer.length)}; images must be under 5 MB.`);
    }
    problems.info.size = imageSize(buffer);
    return problems;
}

// ----------------------------------------------------------
// Validation
// ----------------------------------------------------------
// options:
//   folder           absolute folder holding the publication's files
//   requireApproval  true for the published catalogue
//   categories       Set of category slugs
//   updateInfo       when true, page count and size measured from the PDF
//                    are written back into publication.file (CLI only)

function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
}

function validatePublication(publication, options) {
    const errors = [];
    const warnings = [];
    const label = publication && publication.slug ? publication.slug : "(no slug)";
    const add = function (list) {
        return function (message) {
            list.push(`${label}: ${message}`);
        };
    };
    const error = add(errors);
    const warn = add(warnings);
    const p = publication || {};

    if (!SLUG.test(String(p.slug || ""))) {
        error("slug must be lower-case words joined by hyphens (for example from-idea-to-inbox).");
    }
    if (p.slug === "checkout") {
        error('the slug "checkout" is reserved for the order page.');
    }
    if (!isNonEmptyString(p.title)) {
        error("title is required.");
    } else if (p.title.length > 120) {
        error("title must be 120 characters or fewer.");
    }
    if (p.subtitle !== undefined && typeof p.subtitle !== "string") {
        error("subtitle must be text.");
    }
    if (!isNonEmptyString(p.author)) {
        error("author is required (a person, or Mantech Media).");
    }
    if (!isNonEmptyString(p.publisher)) {
        error("publisher is required.");
    }
    if (!isNonEmptyString(p.summary)) {
        error("summary is required (one or two sentences for cards, the homepage and search results).");
    } else if (p.summary.length > 220) {
        error(`summary is ${p.summary.length} characters; keep it to 220 or fewer.`);
    }
    if (!Array.isArray(p.description) || p.description.filter(isNonEmptyString).length === 0) {
        error("description needs at least one paragraph.");
    }
    if (!options.categories.has(p.category)) {
        error(`category "${p.category}" is not one of: ${[...options.categories].join(", ")}.`);
    }

    // Price: actual configured price only. No "was" prices, discounts or counters.
    const price = p.price || {};
    const amount = Number(price.amount);
    if (!Number.isFinite(amount) || amount < 0 || Math.round(amount * 100) !== amount * 100) {
        error("price.amount must be a number of rand, 0 or more, with at most two decimals (0 for free).");
    }
    if (price.currency !== "ZAR") {
        error('price.currency must be "ZAR".');
    }
    for (const forbidden of ["compareAt", "was", "originalPrice", "discount", "salePrice"]) {
        if (price[forbidden] !== undefined || p[forbidden] !== undefined) {
            error(`"${forbidden}" is not supported: the Library shows only the actual price.`);
        }
    }
    const free = Number.isFinite(amount) && amount === 0;
    if (p.purchaseUrl) {
        if (free) {
            error("purchaseUrl is only for paid publications.");
        } else if (!/^https:\/\/[^\s]+$/.test(p.purchaseUrl)) {
            error("purchaseUrl must be an https:// address.");
        }
    }

    if (p.launchOffer !== undefined && p.launchOffer !== null) {
        const offer = p.launchOffer;
        const after = Number(offer && offer.priceAfter);
        if (free) {
            error("launchOffer is only for paid publications.");
        } else if (!offer || typeof offer !== "object") {
            error("launchOffer must be an object.");
        } else if (offer.days !== undefined && !(Number.isInteger(offer.days) && offer.days > 0)) {
            error("launchOffer.days must be a whole number of days, such as 7 for the first week.");
        } else if (offer.endsOn !== undefined && !ISO_DATE.test(String(offer.endsOn))) {
            error("launchOffer.endsOn must be a YYYY-MM-DD date: the real last day of the launch price.");
        } else if (offer.endsOn === undefined && offer.days === undefined) {
            error("launchOffer needs days (such as 7) or endsOn (the real last day of the launch price).");
        } else if (offer.endsOn === undefined && p.onSaleSoon !== true) {
            error(`launchOffer.endsOn is required once the book is on sale: set it to the first day of sales plus ${offer.days - 1} days.`);
        } else if (!Number.isFinite(after) || after <= amount || Math.round(after * 100) !== after * 100) {
            error("launchOffer.priceAfter must be the real price after the offer, higher than price.amount.");
        } else if (offer.endsOn !== undefined && today() > offer.endsOn) {
            warn(`the launch price ended on ${offer.endsOn}; the site now charges ${formatRand(after)}. Set price.amount to ${after} and remove launchOffer.`);
        }
    }

    if (p.onSaleSoon !== undefined) {
        if (typeof p.onSaleSoon !== "boolean") {
            error("onSaleSoon must be true or false.");
        } else if (p.onSaleSoon && free) {
            error("onSaleSoon is only for paid publications.");
        }
    }

    if (p.checkout !== undefined && p.checkout !== "") {
        if (p.checkout !== "paystack") {
            error('checkout must be "paystack" (or left out).');
        } else if (free) {
            error("checkout is only for paid publications.");
        }
    }

    if (p.orderEmail !== undefined && p.orderEmail !== "") {
        if (free) {
            error("orderEmail is only for paid publications.");
        } else if (typeof p.orderEmail !== "string" || !EMAIL.test(p.orderEmail)) {
            error("orderEmail must be a plain email address, like orders@example.com.");
        }
    }

    if (p.format !== "PDF") {
        error('format must be "PDF".');
    }
    for (const field of ["publishedOn", "updatedOn"]) {
        if (p[field] && !ISO_DATE.test(p[field])) {
            error(`${field} must be a YYYY-MM-DD date.`);
        }
    }
    if (p.isbn && !/^(97[89])?\d{9}[\dX]$/.test(String(p.isbn).replace(/[-\s]/g, ""))) {
        error("isbn is not a valid ISBN-10 or ISBN-13.");
    }

    // Lists
    if (p.learn !== undefined && (!Array.isArray(p.learn) || !p.learn.every(isNonEmptyString))) {
        error("learn must be a list of text items.");
    } else if (!p.learn || p.learn.length === 0) {
        warn("no \"What you will learn\" items.");
    }
    if (p.tableOfContents !== undefined) {
        const valid = Array.isArray(p.tableOfContents) && p.tableOfContents.every(function (entry) {
            return entry && isNonEmptyString(entry.title) &&
                (entry.page === undefined || entry.page === null || Number.isInteger(entry.page)) &&
                (entry.items === undefined || (Array.isArray(entry.items) && entry.items.every(isNonEmptyString)));
        });
        if (!valid) {
            error("tableOfContents entries need a title, an optional whole-number page and optional items (a list of text).");
        }
    }
    if (!p.tableOfContents || p.tableOfContents.length === 0) {
        warn("no table of contents.");
    }

    // Files
    const folder = options.folder;
    const checkFile = function (name, kind, what) {
        if (!isNonEmptyString(name)) {
            return null;
        }
        const result = inspectFile(path.join(folder, name), kind);
        result.errors.forEach(function (message) {
            error(`${what}: ${message}`);
        });
        result.warnings.forEach(function (message) {
            warn(`${what}: ${message}`);
        });
        return result;
    };

    const file = p.file || {};
    if (free) {
        if (!isNonEmptyString(file.name)) {
            error("free publications need their PDF (file.name). Attach it with: node scripts/library.js attach <slug> --pdf <file>");
        } else {
            const result = checkFile(file.name, "pdf", "PDF");
            if (result && result.errors.length === 0) {
                if (options.updateInfo) {
                    file.bytes = result.info.bytes;
                    if (result.info.pages && !file.pagesSetByHand) {
                        file.pages = result.info.pages;
                    }
                    p.file = file;
                } else if (file.bytes !== result.info.bytes) {
                    error("file.bytes does not match the PDF on disk. Re-attach the PDF with the library CLI.");
                }
            }
            if (!Number.isInteger(file.pages) || file.pages < 1) {
                error("file.pages (page count) could not be read from the PDF. Set it by hand with: node scripts/library.js set-pages <slug> <n>");
            }
        }
    } else if (isNonEmptyString(file.name)) {
        error("paid publications must not include the full PDF: the site is public, so anyone could download it. Payments and protected delivery are not built yet. Offer a sample (sample.pdf) instead.");
    } else if (file.pages !== undefined && file.pages !== null && (!Number.isInteger(file.pages) || file.pages < 1)) {
        error("file.pages must be a whole number.");
    }

    const cover = p.cover || {};
    if (isNonEmptyString(cover.file)) {
        const result = checkFile(cover.file, "image", "Cover");
        if (!isNonEmptyString(cover.alt)) {
            error("cover.alt (a description of the cover for screen readers) is required.");
        }
        if (result && result.info.size && result.info.size.width < 600) {
            warn(`cover is ${result.info.size.width}px wide; use at least 1000px so it stays sharp.`);
        }
    } else {
        warn("no cover image: the Library shows a typeset Mantech cover instead.");
    }

    if (isNonEmptyString(p.socialImage)) {
        const result = checkFile(p.socialImage, "image", "Social image");
        const size = result && result.info.size;
        if (size && Math.abs(size.width / size.height - 1.91) > 0.15) {
            warn(`socialImage is ${size.width}x${size.height}; LinkedIn and others expect about 1200x627.`);
        }
    } else {
        warn("no socialImage (1200x627): link previews on LinkedIn will crop the portrait cover.");
    }

    const sample = p.sample || {};
    if (sample.pages !== undefined && !Array.isArray(sample.pages)) {
        error("sample.pages must be a list.");
    }
    (Array.isArray(sample.pages) ? sample.pages : []).forEach(function (page, index) {
        if (!page || !isNonEmptyString(page.file)) {
            error(`sample.pages[${index}] needs a file.`);
            return;
        }
        checkFile(page.file, "image", `Sample page ${index + 1}`);
        if (!isNonEmptyString(page.alt)) {
            error(`sample.pages[${index}].alt is required.`);
        }
    });
    if (isNonEmptyString(sample.pdf)) {
        checkFile(sample.pdf, "pdf", "Sample PDF");
    }
    if ((!sample.pages || sample.pages.length === 0) && !sample.pdf) {
        warn("no sample pages.");
    }

    if (options.requireApproval) {
        const approval = p.approval || {};
        if (!isNonEmptyString(approval.approvedBy) || !isNonEmptyString(approval.approvedAt)) {
            error("published publications need an approval record. Publish only with: node scripts/library.js publish <slug> --approved-by \"Editor name\"");
        }
        if (!isNonEmptyString(p.publishedOn)) {
            error("publishedOn is required for a published publication.");
        }
    }

    return { errors, warnings };
}

function validateCatalogue(catalogue, options) {
    const opts = options || {};
    const root = opts.root || ROOT;
    const errors = [];
    const warnings = [];

    const categories = new Set();
    catalogue.categories.forEach(function (category, index) {
        if (!category || !SLUG.test(String(category.slug || "")) || !isNonEmptyString(category.name)) {
            errors.push(`library category ${index + 1} needs a slug and a name.`);
            return;
        }
        if (categories.has(category.slug)) {
            errors.push(`library category "${category.slug}" is listed twice.`);
        }
        categories.add(category.slug);
    });

    const homepage = catalogue.homepage || {};
    if (!["newest", "hide"].includes(homepage.fallback)) {
        errors.push('library homepage.fallback must be "newest" or "hide".');
    }

    const slugs = new Set();
    for (const publication of catalogue.publications) {
        if (slugs.has(publication.slug)) {
            errors.push(`${publication.slug}: listed twice in ${CATALOGUE_FILE}.`);
        }
        slugs.add(publication.slug);
        const result = validatePublication(publication, {
            folder: publicFolder(root, String(publication.slug || "")),
            requireApproval: opts.requireApproval !== false,
            categories
        });
        errors.push(...result.errors);
        warnings.push(...result.warnings);
    }

    if (homepage.featured && !slugs.has(homepage.featured)) {
        errors.push(`library homepage.featured is "${homepage.featured}", which is not a published publication.`);
    }

    // Anything under assets/library/ is public once deployed: it must belong
    // to a published publication.
    const publicDir = path.join(root, PUBLIC_DIR);
    if (fs.existsSync(publicDir)) {
        for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
            if (entry.isDirectory() && !slugs.has(entry.name)) {
                errors.push(`${PUBLIC_DIR}/${entry.name}/ is public but is not a published publication. Unpublished files belong in ${STAGING_DIR}/.`);
            }
        }
    }

    return { errors, warnings, categories };
}

module.exports = {
    ROOT,
    CATALOGUE_FILE,
    STAGING_DIR,
    PUBLIC_DIR,
    RECORD_FILE,
    SLUG,
    FILE_NAME,
    LIMITS,
    emptyCatalogue,
    loadCatalogue,
    saveCatalogue,
    loadDrafts,
    stagingFolder,
    publicFolder,
    today,
    addDays,
    launchOffer,
    priceAmount,
    formatRand,
    isFree,
    formatPrice,
    formatBytes,
    publicationPath,
    readerPath,
    fileURL,
    readableFile,
    purchaseLink,
    byNewestPublication,
    homepagePublication,
    sniff,
    pdfInfo,
    imageSize,
    inspectFile,
    validatePublication,
    validateCatalogue
};
