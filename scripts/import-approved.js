#!/usr/bin/env node
// ==========================================================
// IMPORT-APPROVED.JS — adds a published editorial-desk record to the site.
// ==========================================================
//   node scripts/import-approved.js path/to/record.json
//
// The record is the JSON shown under "Add to the website" in the editorial
// desk (GET /api/editorial/articles/<id>/export). It is accepted only if it
// carries an approval record (editorial.status "published", approvedBy,
// approvedAt). The script:
//   - refuses to overwrite an existing story (corrections to live stories
//     are made by hand and noted on the story),
//   - inserts the story at the top of data/articles.js,
//   - runs the validator and rebuilds the static pages.
// It does not commit, push or deploy anything.
// ==========================================================

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const ARTICLES = path.join(ROOT, "data", "articles.js");
const file = process.argv[2];

function fail(message) {
    console.error(`Not imported: ${message}`);
    process.exit(1);
}

if (!file) {
    fail("give the path to an exported record JSON file.");
}

let record;
try {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
    record = parsed.record || parsed;
} catch (error) {
    fail(`could not read ${file} as JSON (${error.message}).`);
}

const approval = record && record.editorial;
if (!approval || approval.status !== "published" || !approval.approvedBy || !approval.approvedAt) {
    fail("the record has no approval. Only stories an approver has approved and published in the editorial desk can be imported.");
}

if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(record.id || ""))) {
    fail("the record has no valid id.");
}

const source = fs.readFileSync(ARTICLES, "utf8");

if (source.includes(`id: "${record.id}"`) || source.includes(`"id": "${record.id}"`)) {
    fail(`a story with id "${record.id}" is already on the site. Published stories are never overwritten by this script.`);
}

const marker = "const articles = [";
const at = source.indexOf(marker);
if (at === -1) {
    fail("could not find the articles array in data/articles.js.");
}

const literal = JSON.stringify(record, null, 4)
    .split("\n")
    .map(function (line) {
        return `    ${line}`;
    })
    .join("\n");

const insertAt = at + marker.length;
const updated = `${source.slice(0, insertAt)}\n${literal},${source.slice(insertAt)}`;
fs.writeFileSync(ARTICLES, updated);

try {
    execFileSync(process.execPath, [path.join(ROOT, "validate-articles.js")], { stdio: "inherit" });
    execFileSync(process.execPath, [path.join(ROOT, "scripts", "build-site.js")], { stdio: "inherit" });
} catch {
    fs.writeFileSync(ARTICLES, source);
    fail("validation or the build failed, so data/articles.js was restored. Fix the record and try again.");
}

console.log(`Imported "${record.title}" (${record.id}). Review the diff, then commit and deploy when you are ready.`);
