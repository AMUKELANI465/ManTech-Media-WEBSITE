#!/usr/bin/env node
// ==========================================================
// IMPORT-DRAFTS.MJS — load prepared drafts into the editorial desk as
// unapproved Draft stories.
// ==========================================================
//   node scripts/import-drafts.mjs                  dry run (default): check every
//                                                   draft, show what would happen
//   node scripts/import-drafts.mjs --bundle out.json
//                                                   dry run + write a bundle file for
//                                                   the desk's "Import drafts" panel
//   node scripts/import-drafts.mjs --api https://<worker> --origin https://<site> --import
//                                                   import over the API; reads a Clerk
//                                                   session token from MANTECH_EDITOR_TOKEN
//
// Other options: --dir <folder> (default _editorial/drafts), --only id1,id2,
// --json (machine-readable report).
//
// Recommended route: write a bundle and import it in the editorial desk
// (pages/editor.html → "Import drafts"). The desk uses your signed-in session,
// so no token ever leaves the browser. Clerk session tokens expire after
// about a minute, which is why the command-line import is the fallback.
//
// Safety: stories are created with status "draft" through
// POST /api/editorial/articles, the same route the desk uses. Nothing is
// submitted, approved or published, no approval fields or video verification
// are sent, and existing stories are never changed (idempotent). The token is
// never printed or written to disk.
// ==========================================================

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shared = require(path.join(ROOT, "js", "draft-import.js"));

function parseArgs(argv) {
    const options = { dir: path.join(ROOT, "_editorial", "drafts"), only: null, bundle: null, api: null, origin: null, doImport: false, json: false };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const next = function () {
            if (i + 1 >= argv.length) { throw new Error(`${arg} needs a value.`); }
            i += 1;
            return argv[i];
        };
        if (arg === "--dir") { options.dir = path.resolve(next()); }
        else if (arg === "--only") { options.only = next().split(",").map((s) => s.trim()).filter(Boolean); }
        else if (arg === "--bundle") { options.bundle = path.resolve(next()); }
        else if (arg === "--api") { options.api = next().replace(/\/+$/, ""); }
        else if (arg === "--origin") { options.origin = next().replace(/\/+$/, ""); }
        else if (arg === "--import") { options.doImport = true; }
        else if (arg === "--dry-run") { options.doImport = false; }
        else if (arg === "--json") { options.json = true; }
        else if (arg === "--help" || arg === "-h") { options.help = true; }
        else { throw new Error(`Unknown option ${arg}. Use --help.`); }
    }
    return options;
}

/** Read every *.json draft in a folder. Unreadable files become entries with parseError. */
export function readDrafts(dir, only) {
    const files = fs.readdirSync(dir).filter((name) => name.endsWith(".json")).sort();
    return files
        .map(function (fileName) {
            try {
                return { fileName, draft: JSON.parse(fs.readFileSync(path.join(dir, fileName), "utf8")) };
            } catch (error) {
                return { fileName, draft: null, parseError: error.message };
            }
        })
        .filter((entry) => !only || (entry.draft && entry.draft.article && only.includes(entry.draft.article.id)));
}

/**
 * Check drafts against the shared rules, the Worker's own create schema and
 * its readiness rules (except the video check, which only the desk can run).
 */
export async function planWithServerRules(entries, existingIds) {
    const editorial = await import(pathToFileURL(path.join(ROOT, "cloudflare-api", "src", "editorial.js")).href);
    const { categories } = await import(pathToFileURL(path.join(ROOT, "cloudflare-api", "src", "schemas.js")).href);
    const plan = shared.planImport(entries, existingIds, {
        categories,
        imageExists: (url) => fs.existsSync(path.join(ROOT, url))
    });
    plan.forEach(function (item) {
        const entry = entries.find((candidate) => candidate.fileName === item.fileName);
        if (!entry || !entry.draft) { return; }
        const payload = shared.toCreatePayload(entry.draft, entry.fileName);
        const parsed = editorial.createArticleSchema.safeParse(payload);
        if (!parsed.success) {
            parsed.error.issues.slice(0, 5).forEach(function (issue) {
                item.problems.push(`API schema: ${issue.path.join(".")}: ${issue.message}`);
            });
        } else {
            const readiness = editorial.readinessProblems({ ...parsed.data, revision: 1, videoCheck: null, videoException: null }, "approve")
                .filter((problem) => !problem.startsWith("Video not yet verified"));
            readiness.forEach((problem) => item.problems.push(`Desk readiness: ${problem}`));
        }
        if (item.problems.length) { item.action = "blocked"; }
    });
    return plan;
}

function printReport(results, heading) {
    const summary = shared.summarise(results);
    console.log(`\n${heading}`);
    console.log("=".repeat(heading.length));
    results.forEach(function (item) {
        const label = { create: "WOULD IMPORT", created: "IMPORTED", exists: "ALREADY IN DESK", blocked: "BLOCKED", failed: "FAILED" }[item.action] || item.action;
        console.log(`${label.padEnd(16)} ${item.id || "(no id)"}  [${item.fileName}]  ${item.words} words${item.result ? `  → ${item.result}` : ""}`);
        item.problems.forEach((problem) => console.log(`                   problem: ${problem}`));
        item.warnings.forEach((warning) => console.log(`                   warning: ${warning}`));
    });
    console.log(`\nTotal ${summary.total}: ${summary.planned} to import, ${summary.created} imported, ${summary.exists} already in the desk, ${summary.blocked} blocked, ${summary.failed} failed.`);
    console.log("No story was submitted, approved or published.");
    return summary;
}

async function main() {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
        console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 28).join("\n"));
        return 0;
    }
    const entries = readDrafts(options.dir, options.only);
    if (entries.length === 0) {
        console.error(`No drafts found in ${options.dir}${options.only ? ` matching ${options.only.join(", ")}` : ""}.`);
        return 1;
    }

    let existing = [];
    let request = null;
    if (options.doImport) {
        const token = String(process.env.MANTECH_EDITOR_TOKEN || "").trim();
        if (!options.api || !options.origin) {
            console.error("--import needs --api <worker URL> and --origin <site origin allowed by the Worker>.");
            return 1;
        }
        if (!/^https:\/\//.test(options.api) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(options.api)) {
            console.error("--api must be an https:// URL (or http://localhost for a local Worker).");
            return 1;
        }
        if (!token) {
            console.error("Set MANTECH_EDITOR_TOKEN to a current Clerk session token (it is not printed or stored).");
            return 1;
        }
        request = async function (method, route, body) {
            const response = await fetch(`${options.api}${route}`, {
                method,
                headers: { Authorization: `Bearer ${token}`, Origin: options.origin, "Content-Type": "application/json" },
                body: body ? JSON.stringify(body) : undefined
            });
            let json = null;
            try { json = await response.json(); } catch { json = null; }
            return { status: response.status, body: json };
        };
        const list = await request("GET", "/api/editorial/articles");
        if (list.status !== 200) {
            console.error(`Could not list existing stories: ${list.body && list.body.error ? list.body.error.message : `HTTP ${list.status}`}. Nothing was imported.`);
            return 1;
        }
        existing = list.body.articles.map((article) => article.id);
    }

    const plan = await planWithServerRules(entries, existing);

    if (options.bundle) {
        const ready = plan.filter((item) => item.action !== "blocked").map((item) => item.fileName);
        const bundle = {
            kind: "mantech-draft-import",
            version: 1,
            createdAt: new Date().toISOString(),
            note: "Prepared drafts for the editorial desk. Importing creates unapproved Draft stories only.",
            entries: entries.filter((entry) => ready.includes(entry.fileName)).map((entry) => ({ fileName: entry.fileName, draft: entry.draft })),
            blocked: plan.filter((item) => item.action === "blocked").map((item) => ({ fileName: item.fileName, id: item.id, problems: item.problems }))
        };
        fs.writeFileSync(options.bundle, JSON.stringify(bundle, null, 2) + "\n");
        console.log(`Bundle written: ${options.bundle} (${bundle.entries.length} drafts ready, ${bundle.blocked.length} blocked and left out).`);
    }

    let results;
    if (options.doImport) {
        results = await shared.runImport(entries, plan, (payload) => request("POST", "/api/editorial/articles", payload));
    } else {
        results = plan.map((item) => ({ ...item, result: item.action === "create" ? "dry run" : undefined }));
    }

    if (options.json) {
        console.log(JSON.stringify({ mode: options.doImport ? "import" : "dry-run", summary: shared.summarise(results), results }, null, 2));
    } else {
        printReport(results, options.doImport ? "Draft import" : "Draft import: dry run (nothing sent)");
    }
    const summary = shared.summarise(results);
    return summary.failed ? 1 : summary.blocked ? 2 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().then((code) => { process.exitCode = code; }).catch(function (error) {
        console.error(`Import stopped: ${error.message}`);
        process.exitCode = 1;
    });
}
