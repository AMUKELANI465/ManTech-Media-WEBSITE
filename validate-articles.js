const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const sourcePath =
    path.join(__dirname, "data", "articles.js");

const context = {
    console: {
        log() {}
    }
};

vm.createContext(context);
vm.runInContext(
    `${fs.readFileSync(sourcePath, "utf8")}\nglobalThis.validationArticles = articles;`,
    context,
    {
        filename: sourcePath
    }
);

const articles =
    context.validationArticles;

const errors = [];
const articleIds = new Set();
const headlines = new Set();
const paragraphs = new Set();
const categories = new Set([
    "news",
    "apple",
    "devices",
    "business",
    "south-africa"
]);

if (!Array.isArray(articles)) {
    throw new Error("data/articles.js must define an articles array.");
}

for (const article of articles) {

    const label =
        article && article.id ? article.id : "(missing id)";

    if (!article || typeof article !== "object") {
        errors.push(`${label}: article record must be an object.`);
        continue;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.id || "")) {
        errors.push(`${label}: id must be a lowercase URL-safe slug.`);
    }

    if (articleIds.has(article.id)) {
        errors.push(`${label}: duplicate article id.`);
    }
    articleIds.add(article.id);

    if (!article.title || !article.description) {
        errors.push(`${label}: title and SEO description are required.`);
    }

    if (
        article.description &&
        (article.description.length < 50 || article.description.length > 160)
    ) {
        errors.push(`${label}: SEO description should be 50-160 characters.`);
    }

    const normalizedHeadline =
        String(article.title || "").trim().toLowerCase();

    if (headlines.has(normalizedHeadline)) {
        errors.push(`${label}: duplicate headline.`);
    }
    headlines.add(normalizedHeadline);

    if (!categories.has(article.category)) {
        errors.push(`${label}: unknown category "${article.category}".`);
    }

    const parsedDate =
        new Date(`${article.date}T00:00:00Z`);

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(article.date || "") ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== article.date
    ) {
        errors.push(`${label}: publication date must use YYYY-MM-DD.`);
    }

    if (
        !article.image ||
        (!/^https:\/\//i.test(article.image) && !/^\/assets\//.test(article.image))
    ) {
        errors.push(`${label}: featured image must use HTTPS or a root-relative /assets path.`);
    }

    if (!Array.isArray(article.content)) {
        errors.push(`${label}: content must be an array.`);
        continue;
    }

    const sourceBlocks =
        article.content.filter(function (block) {
            return block.type === "source";
        });

    if (sourceBlocks.length === 0) {
        errors.push(`${label}: add at least one source reference.`);
    }

    for (const source of sourceBlocks) {
        if (!source.text || !/^https:\/\//i.test(source.url || "")) {
            errors.push(`${label}: each source needs a label and HTTPS URL.`);
        }
    }

    for (const block of article.content) {

        if (block.type !== "paragraph" || !block.text) {
            continue;
        }

        const normalizedParagraph =
            block.text.trim().toLowerCase().replace(/\s+/g, " ");

        if (paragraphs.has(normalizedParagraph)) {
            errors.push(`${label}: duplicate paragraph content detected.`);
        }
        paragraphs.add(normalizedParagraph);

    }

}

if (errors.length > 0) {
    console.error(`Article validation failed with ${errors.length} issue(s):`);
    errors.forEach(function (error) {
        console.error(`- ${error}`);
    });
    process.exitCode = 1;
} else {
    console.log(`Validated ${articles.length} articles: required metadata, categories and source links are present.`);

    const belowParagraphTarget =
        articles.filter(function (article) {
            return article.content.filter(function (block) {
                return block.type === "paragraph";
            }).length < 5;
        }).length;

    if (belowParagraphTarget > 0) {
        console.warn(
            `${belowParagraphTarget} article(s) have fewer than five body paragraphs; review and expand only when sources support more detail.`
        );
    }
}
