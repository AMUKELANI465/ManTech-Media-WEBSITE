// ==========================================================
// LIBRARY-FIXTURES.JS — generated stand-in files for tests and the
// local layout demo (node scripts/build-preview.js --library-demo).
// ==========================================================
// Nothing here is a Mantech Media publication. The PDF and page images are
// drawn in code, say on every page that they are placeholders, and are only
// ever written to temporary folders or to the git-ignored _preview/ folder.
// ==========================================================

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

function pdfText(value) {
    return String(value).replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7e]/g, "?");
}

// A small, valid PDF: A4 pages with a heading and lines of text.
// pages: [{ heading: "...", lines: ["...", ...] }]
function makePdf(pages) {
    const objects = [];
    const add = function (body) {
        objects.push(body);
        return objects.length;
    };
    const catalog = add("");
    const pageTree = add("");
    const sans = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    const serif = add("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>");
    const kids = [];

    pages.forEach(function (page, index) {
        const commands = [
            "0.76 0.64 0.40 rg 56 780 483 2 re f",
            "0 0 0 rg",
            `BT /F1 9 Tf 56 792 Td (${pdfText("PLACEHOLDER - NOT A MANTECH MEDIA PUBLICATION")}) Tj ET`,
            `BT /F2 26 Tf 56 730 Td (${pdfText(page.heading)}) Tj ET`
        ];
        (page.lines || []).forEach(function (line, lineIndex) {
            commands.push(`BT /F2 12 Tf 56 ${690 - lineIndex * 20} Td (${pdfText(line)}) Tj ET`);
        });
        commands.push(`BT /F1 9 Tf 290 40 Td (${index + 1}) Tj ET`);
        const stream = commands.join("\n");
        const content = add(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`);
        kids.push(add(`<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${sans} 0 R /F2 ${serif} 0 R >> >> /Contents ${content} 0 R >>`));
    });

    objects[catalog - 1] = `<< /Type /Catalog /Pages ${pageTree} 0 R >>`;
    objects[pageTree - 1] = `<< /Type /Pages /Kids [${kids.map(function (id) { return `${id} 0 R`; }).join(" ")}] /Count ${kids.length} >>`;

    let output = "%PDF-1.4\n";
    const offsets = [];
    objects.forEach(function (body, index) {
        offsets.push(Buffer.byteLength(output, "latin1"));
        output += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = Buffer.byteLength(output, "latin1");
    output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach(function (offset) {
        output += `${String(offset).padStart(10, "0")} 00000 n \n`;
    });
    output += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(output, "latin1");
}

// A PNG "page": white sheet, gold rule, a dark heading bar and grey text lines.
function makePagePng(options) {
    const opts = options || {};
    const width = opts.width || 420;
    const height = opts.height || Math.round(width * 1.414);
    const seed = opts.seed || 1;
    const pixels = Buffer.alloc(width * height * 3, 0xff);

    const rect = function (x, y, w, h, rgb) {
        for (let row = Math.max(0, y); row < Math.min(height, y + h); row += 1) {
            for (let col = Math.max(0, x); col < Math.min(width, x + w); col += 1) {
                const at = (row * width + col) * 3;
                pixels[at] = rgb[0];
                pixels[at + 1] = rgb[1];
                pixels[at + 2] = rgb[2];
            }
        }
    };

    const margin = Math.round(width * 0.1);
    const unit = Math.max(2, Math.round(width / 140));
    rect(margin, margin, width - margin * 2, unit, [195, 164, 103]);
    rect(margin, margin + unit * 6, Math.round((width - margin * 2) * (0.55 + (seed % 3) * 0.1)), unit * 5, [17, 17, 17]);
    let y = margin + unit * 18;
    let line = 0;
    while (y < height - margin) {
        const paragraphEnd = (line + seed) % 6 === 5;
        const length = paragraphEnd ? 0.45 + ((line * 7 + seed) % 4) * 0.1 : 0.92 + ((line * 3 + seed) % 3) * 0.03;
        rect(margin, y, Math.round((width - margin * 2) * Math.min(1, length)), unit, [190, 190, 186]);
        y += unit * (paragraphEnd ? 5 : 3);
        line += 1;
    }

    const raw = Buffer.alloc((width * 3 + 1) * height);
    for (let row = 0; row < height; row += 1) {
        raw[row * (width * 3 + 1)] = 0;
        pixels.copy(raw, row * (width * 3 + 1) + 1, row * width * 3, (row + 1) * width * 3);
    }

    const chunk = function (type, data) {
        const length = Buffer.alloc(4);
        length.writeUInt32BE(data.length);
        const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
        const crc = Buffer.alloc(4);
        crc.writeUInt32BE(zlib.crc32(body) >>> 0);
        return Buffer.concat([length, body, crc]);
    };
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header[8] = 8;
    header[9] = 2;
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk("IHDR", header),
        chunk("IDAT", zlib.deflateSync(raw)),
        chunk("IEND", Buffer.alloc(0))
    ]);
}

// Layout demo for the local preview only. Writes files into
// <root>/assets/library/<slug>/ and returns the records (unapproved).
function writeLayoutDemo(root, today) {
    const date = today || new Date().toISOString().slice(0, 10);
    const notice = "Generated by the local preview to check the Library layout. It is not a Mantech Media publication and is never published.";
    const pdfPages = function (title, count) {
        return Array.from({ length: count }, function (_, index) {
            return {
                heading: index === 0 ? title : `Placeholder section ${index}`,
                lines: [
                    "This page is a placeholder generated for the local Library preview.",
                    "Replace it with the real publication before anything is published."
                ]
            };
        });
    };
    const write = function (slug, name, buffer) {
        const folder = path.join(root, "assets", "library", slug);
        fs.mkdirSync(folder, { recursive: true });
        fs.writeFileSync(path.join(folder, name), buffer);
        return buffer.length;
    };

    const freeSlug = "layout-demo-free-guide";
    const freePdf = makePdf(pdfPages("Layout demo: free guide", 6));
    const freeBytes = write(freeSlug, `${freeSlug}.pdf`, freePdf);
    [1, 2, 3].forEach(function (seed) {
        write(freeSlug, `sample-0${seed}.png`, makePagePng({ seed }));
    });

    const paidSlug = "layout-demo-paid-report";
    write(paidSlug, `${paidSlug}-sample.pdf`, makePdf(pdfPages("Layout demo: report sample", 3)));

    const kitSlug = "layout-demo-toolkit";
    const kitPdf = makePdf(pdfPages("Layout demo: toolkit", 2));
    const kitBytes = write(kitSlug, `${kitSlug}.pdf`, kitPdf);

    const common = {
        author: "Mantech Media",
        publisher: "Mantech Media",
        format: "PDF",
        language: "English",
        edition: "Layout demo",
        publishedOn: date,
        keywords: ["layout demo"],
        cover: { file: "", alt: "" },
        socialImage: "",
        demo: true
    };

    return [
        Object.assign({}, common, {
            slug: freeSlug,
            title: "Layout Demo: A Free Guide",
            subtitle: "A placeholder that shows how a free publication will look",
            category: "guides",
            summary: "A generated placeholder for checking the Library's design: cover, price, actions, contents and sample pages. Not a real publication.",
            description: [notice, "Every field on this page comes from the same record format the real guide will use, so the editor can check spacing, wording and actions before the first publication is ready."],
            audience: "The editor, checking the Library before launch.",
            learn: ["How the table of contents is laid out", "How sample pages open in the viewer", "How the download and read-online actions behave", "How the page reads on a phone"],
            tableOfContents: [
                { title: "Introduction", page: 1 },
                { title: "Placeholder section one", page: 2, items: ["A sub-topic", "Another sub-topic"] },
                { title: "Placeholder section two", page: 4 },
                { title: "Closing notes", page: 6 }
            ],
            price: { amount: 0, currency: "ZAR" },
            file: { name: `${freeSlug}.pdf`, bytes: freeBytes, pages: 6 },
            sample: {
                pages: [1, 2, 3].map(function (seed) {
                    return { file: `sample-0${seed}.png`, alt: `Placeholder sample page ${seed}: grey lines standing in for text`, caption: `Placeholder page ${seed}` };
                }),
                pdf: ""
            }
        }),
        Object.assign({}, common, {
            slug: paidSlug,
            title: "Layout Demo: A Paid Report",
            subtitle: "How a future paid edition will be presented",
            category: "reports",
            summary: "A generated placeholder showing a paid edition with an example price, a readable sample and no checkout. Not a real publication.",
            description: [notice, "Paid editions show their configured price only. Until payments exist, the full PDF is never placed on the public site; readers can open a sample."],
            learn: ["How a configured price is shown", "How the sample reader works"],
            tableOfContents: [{ title: "Placeholder findings", page: 1 }, { title: "Placeholder method", page: 12 }],
            price: { amount: 149, currency: "ZAR" },
            file: { name: "", bytes: 0, pages: 24 },
            sample: { pages: [], pdf: `${paidSlug}-sample.pdf` }
        }),
        Object.assign({}, common, {
            slug: kitSlug,
            title: "Layout Demo: A Toolkit",
            subtitle: "",
            category: "resources",
            summary: "A generated placeholder with no cover image, no samples and no table of contents, to check how sparse records look. Not a real publication.",
            description: [notice],
            learn: [],
            tableOfContents: [],
            price: { amount: 0, currency: "ZAR" },
            file: { name: `${kitSlug}.pdf`, bytes: kitBytes, pages: 2 },
            sample: { pages: [], pdf: "" }
        })
    ];
}

module.exports = { makePdf, makePagePng, writeLayoutDemo };
