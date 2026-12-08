#!/usr/bin/env node
// ==========================================================
// BUILD-PREVIEW.JS — a private, local preview of the site with the
// prepared drafts shown as if they were published.
// ==========================================================
//   node scripts/build-preview.js            build into _preview/
//   node scripts/build-preview.js --serve    build, then serve it at
//                                            http://127.0.0.1:5700/
//   options: --port <n>, --out <folder>
//            --library-demo   also add three generated, clearly labelled
//                             placeholder publications, to check the
//                             Library's layout before real ones exist
//
// What it does:
//   1. Copies the public site into _preview/ (never the repository's own
//      articles/, category/, sitemap.xml or data/articles.js).
//   2. Adds every draft in _editorial/drafts/ to the preview's copy of
//      data/articles.js. A draft whose ID matches a live story (a proposed
//      rewrite) replaces it in the preview only. Library drafts in
//      _editorial/library/ are added to the preview's data/library.json.
//   3. Runs the normal site build inside _preview/.
//   4. Marks every page: a "Local preview" banner, a per-story draft notice
//      and <meta name="robots" content="noindex, nofollow">.
//
// Safety: nothing outside _preview/ is written. _preview/ is git-ignored and,
// like every folder starting with "_", is not published by GitHub Pages.
// The preview is not approval: drafts stay drafts until the editor approves
// them in the editorial desk.
// ==========================================================

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
    const options = { out: path.join(ROOT, "_preview"), serve: false, port: 5700 };
    for (let i = 0; i < argv.length; i += 1) {
        if (argv[i] === "--serve") { options.serve = true; }
        else if (argv[i] === "--port") { options.port = Number(argv[i += 1]); }
        else if (argv[i] === "--out") { options.out = path.resolve(argv[i += 1]); }
        else if (argv[i] === "--library-demo") { options.libraryDemo = true; }
        else if (argv[i] === "--help" || argv[i] === "-h") { options.help = true; }
        else { throw new Error(`Unknown option ${argv[i]}`); }
    }
    return options;
}

// Folders and files of the repository that are not part of the public site,
// or that the preview build regenerates itself.
const SKIP = new Set([".git", "node_modules", "cloudflare-api", "_editorial", "_docs", "_preview", "articles", "category", "library", "sitemap.xml", "CNAME"]);

function copySite(out) {
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    for (const entry of fs.readdirSync(ROOT)) {
        if (SKIP.has(entry) || entry.startsWith(".")) { continue; }
        fs.cpSync(path.join(ROOT, entry), path.join(out, entry), { recursive: true });
    }
}

function wordCount(blocks) {
    return blocks.map(function (block) {
        if (block.type === "paragraph" || block.type === "quote") { return block.text || ""; }
        if (block.type === "list") { return (block.items || []).join(" "); }
        return "";
    }).join(" ").split(/\s+/).filter(Boolean).length;
}

function readDrafts(categories) {
    const dir = path.join(ROOT, "_editorial", "drafts");
    if (!fs.existsSync(dir)) { return []; }
    return fs.readdirSync(dir).filter((name) => name.endsWith(".json")).sort().map(function (name) {
        const draft = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
        const article = draft.article;
        const category = categories.find((item) => item.slug === article.category);
        return {
            record: {
                id: article.id,
                title: article.title,
                description: article.description,
                category: article.category,
                categoryName: category ? category.name : article.category,
                topics: article.topics || [],
                date: draft.preparedOn || new Date().toISOString().slice(0, 10),
                readTime: `${Math.max(1, Math.round(wordCount(article.content) / 220))} min read`,
                image: article.image.url,
                imageAlt: article.image.alt,
                imageCredit: { text: article.image.creditText, url: article.image.creditUrl, rights: article.image.rights },
                content: article.content
            },
            proposal: draft.proposal || { type: "new" },
            status: draft.status
        };
    });
}

function loadCategories(out) {
    const vm = require("node:vm");
    const context = { window: {}, console: { log() {} } };
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(path.join(out, "data", "categories.js"), "utf8") + "\n;this.__c = categoryTaxonomy;", context);
    return context.__c;
}

function writePreviewData(out, drafts) {
    const file = path.join(out, "data", "articles.js");
    let source = fs.readFileSync(file, "utf8");
    const replaced = [];
    for (const { record } of drafts) {
        // remove the live record with the same ID (a proposed rewrite)
        const pattern = new RegExp(`\\n\\s*\\{\\s*\\n\\s*"?id"?:\\s*"${record.id}"[\\s\\S]*?\\n    \\},?(?=\\n)`);
        if (pattern.test(source)) {
            source = source.replace(pattern, "");
            replaced.push(record.id);
        }
    }
    const marker = "const articles = [";
    if (!source.includes(marker)) { throw new Error("could not find the articles array in the preview data."); }
    source = source.replace(marker, `${marker}\n    // PREVIEW ONLY: unapproved drafts from _editorial/drafts/\n${drafts.map((d) => "    " + JSON.stringify(d.record) + ",").join("\n")}`);
    fs.writeFileSync(file, source);

    // Preview curation: lead with the drafts, keep the editors' format.
    const trendingFile = path.join(out, "data", "trending.js");
    const pick = ["caf-awards-2026-mokoena-sundowns", "starlink-south-africa-icasa-notice", "github-octoverse-2026-agents-start-40-percent-pull-requests", "banyana-banyana-world-cup-playoffs-ecuador", "easyequities-cyberattack-what-we-know", "humanoid-robots-leave-the-lab-china-lg"]
        .filter((id) => drafts.some((d) => d.record.id === id));
    if (pick.length) {
        fs.writeFileSync(trendingFile, `// PREVIEW ONLY: a proposed selection for the local preview.\nconst trendingNow = ${JSON.stringify({
            updated: drafts[0].record.date,
            lead: "starlink-south-africa-icasa-notice",
            label: "Chosen by our editors, not ranked by clicks.",
            items: pick.filter((id) => id !== "starlink-south-africa-icasa-notice").map((id) => ({ id }))
        }, null, 4)};\n`);
    }
    return replaced;
}

// Library drafts (and, with --library-demo, generated placeholders) are
// added to the preview's catalogue as if published. The preview build runs
// with --preview, so they need no approval record there.
function addLibraryDrafts(out, options) {
    const core = require(path.join(out, "scripts", "library-core.js"));
    const catalogue = core.loadCatalogue(out);
    const added = { drafts: [], demo: [] };
    const today = new Date().toISOString().slice(0, 10);

    for (const draft of core.loadDrafts(ROOT)) {
        const source = core.stagingFolder(ROOT, draft.slug);
        const target = core.publicFolder(out, draft.slug);
        fs.mkdirSync(target, { recursive: true });
        for (const name of fs.readdirSync(source)) {
            if (name !== core.RECORD_FILE && !name.startsWith(".")) {
                fs.copyFileSync(path.join(source, name), path.join(target, name));
            }
        }
        const record = Object.assign({}, draft, { publishedOn: draft.publishedOn || today });
        delete record.status;
        catalogue.publications = catalogue.publications.filter((item) => item.slug !== record.slug);
        catalogue.publications.unshift(record);
        added.drafts.push(record.slug);
    }

    if (options.libraryDemo) {
        const fixtures = require(path.join(out, "scripts", "library-fixtures.js"));
        const demo = fixtures.writeLayoutDemo(out, today);
        catalogue.publications.push(...demo);
        added.demo = demo.map((item) => item.slug);
        if (!catalogue.homepage.featured && added.drafts.length === 0) {
            catalogue.homepage.featured = demo[0].slug;
        }
    }

    core.saveCatalogue(out, catalogue);
    return added;
}

const BANNER_CSS = `
/* Local preview banner (added by scripts/build-preview.js) */
.preview-banner {
    position: sticky;
    top: 0;
    z-index: 2000;
    padding: 10px 18px;
    background: #fff3c4;
    border-bottom: 1px solid #e0c45c;
    color: #4a3b00;
    font-size: 13px;
    line-height: 1.5;
    text-align: center;
}
.preview-banner strong { font-weight: 700; }
`;

function markPages(out, drafts, libraryAdded) {
    const libraryDrafts = new Set((libraryAdded && libraryAdded.drafts) || []);
    const libraryDemo = new Set((libraryAdded && libraryAdded.demo) || []);
    const draftIds = new Map(drafts.map((d) => [d.record.id, d]));
    const retiring = new Map();
    drafts.forEach(function (d) {
        (d.proposal.replaces || []).filter((id) => id !== d.record.id).forEach((id) => retiring.set(id, d.record.id));
    });
    fs.appendFileSync(path.join(out, "css", "style.css"), BANNER_CSS);

    const walk = function (dir) {
        return fs.readdirSync(dir, { withFileTypes: true }).flatMap(function (entry) {
            const full = path.join(dir, entry.name);
            return entry.isDirectory() ? walk(full) : (entry.name.endsWith(".html") ? [full] : []);
        });
    };
    let pages = 0;
    for (const file of walk(out)) {
        let html = fs.readFileSync(file, "utf8");
        const rel = path.relative(out, file).split(path.sep).join("/");
        const id = (rel.match(/^articles\/([^/]+)\/index\.html$/) || [])[1];
        let notice = `<strong>Local preview</strong>, not the live site. It includes ${drafts.length} unapproved drafts; nothing here is published.`;
        if (id && draftIds.has(id)) {
            const d = draftIds.get(id);
            notice = d.proposal.type === "merge"
                ? `<strong>Local preview: unapproved rewrite.</strong> This draft would replace the live story at this address (and merge ${d.proposal.replaces.filter((x) => x !== id).join(", ")}). Awaiting editor approval.`
                : `<strong>Local preview: unapproved draft.</strong> This story is not published. Awaiting editor approval in the editorial desk.`;
        } else if (/^library\/[^/]+\//.test(rel)) {
            const slug = rel.split("/")[1];
            if (libraryDemo.has(slug)) {
                notice = "<strong>Local preview: layout demo.</strong> This is a generated placeholder, not a Mantech Media publication. It is never published.";
            } else if (libraryDrafts.has(slug)) {
                notice = "<strong>Local preview: unpublished Library draft.</strong> Not approved and not on the live site. Publish only with node scripts/library.js publish after the editor approves it.";
            }
        } else if (id && retiring.has(id)) {
            notice = `<strong>Local preview.</strong> This live story is proposed for retirement; its content is merged into <a href="/articles/${retiring.get(id)}/">${retiring.get(id)}</a>. Nothing changes until the editor decides.`;
        }
        html = html.replace(/<head>/, '<head>\n    <meta name="robots" content="noindex, nofollow">');
        html = html.replace(/(<body[^>]*>)/, `$1\n    <div class="preview-banner" role="note">${notice}</div>`);
        fs.writeFileSync(file, html);
        pages += 1;
    }
    return pages;
}

function serve(out, port) {
    const types = { ".pdf": "application/pdf", ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".xml": "application/xml", ".txt": "text/plain", ".ico": "image/x-icon", ".webp": "image/webp" };
    const root = path.resolve(out);
    http.createServer(function (req, res) {
        let file = path.join(root, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
        if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) { file = path.join(file, "index.html"); }
        if (!fs.existsSync(file)) {
            res.writeHead(404, { "content-type": types[".html"] });
            return res.end(fs.readFileSync(path.join(root, "404.html")));
        }
        res.writeHead(200, { "content-type": types[path.extname(file).toLowerCase()] || "application/octet-stream" });
        fs.createReadStream(file).pipe(res);
    }).listen(port, "127.0.0.1", function () {
        console.log(`Preview: http://127.0.0.1:${port}/  (Ctrl+C to stop)`);
    });
}

function main() {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
        console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 25).join("\n"));
        return;
    }
    const out = options.out;
    if (path.resolve(out) === ROOT) { throw new Error("--out must not be the repository itself."); }

    copySite(out);
    const categories = loadCategories(out);
    const drafts = readDrafts(categories);
    const replaced = writePreviewData(out, drafts);
    const libraryAdded = addLibraryDrafts(out, options);

    const build = execFileSync(process.execPath, [path.join(out, "scripts", "build-site.js"), "--preview"], { cwd: out, encoding: "utf8" });
    const pages = markPages(out, drafts, libraryAdded);

    console.log(build.trim());
    console.log(`Preview built in ${path.relative(ROOT, out) || out}: ${drafts.length} drafts added (${replaced.length} replace live stories in the preview: ${replaced.join(", ") || "none"}), ${pages} pages marked "Local preview".`);
    console.log(`Library: ${libraryAdded.drafts.length} draft publication(s)${libraryAdded.demo.length ? `, ${libraryAdded.demo.length} generated layout-demo placeholders` : ""}.`);
    console.log("Nothing outside the preview folder was changed. Drafts remain unapproved.");

    if (options.serve) { serve(out, options.port); }
}

main();
