// ==========================================================
// ARTICLE.JS — runs only on pages/article.html
// ==========================================================
// Reads ?id= from the URL (e.g. article.html?id=tesla-roadster-flying-claim),
// finds the matching entry in articles[] (data/articles.js), and
// fills in the headline, body copy, source links and social metadata.
// If the id doesn't match anything, it shows a "story not found"
// state instead of a blank page.
// ==========================================================

console.log("Mantech article page is running.");


// ==========================================
// GET ARTICLE ID
// ==========================================

const parameters =
    new URLSearchParams(window.location.search);

const articleId =
    parameters.get("id");


// ==========================================
// FIND ARTICLE
// ==========================================

// Retired story IDs whose subject is covered by a current story live in
// data/redirects.js. Every other unknown ID keeps the noindex "story not
// found" page below.
const retiredStoryReplacements =
    typeof retiredStories !== "undefined" ? retiredStories : {};

const replacementId =
    Object.prototype.hasOwnProperty.call(retiredStoryReplacements, articleId)
        ? retiredStoryReplacements[articleId]
        : "";

const article =
    articles.find(function (item) {

        return item.id === articleId;

    }) ||
    articles.find(function (item) {

        return replacementId !== "" && item.id === replacementId;

    });


// ==========================================
// ARTICLE ELEMENTS
// ==========================================

const headline =
    document.getElementById("articleHeadline");

const description =
    document.getElementById("articleDek");

const category =
    document.getElementById("articleCategory");

const date =
    document.getElementById("articleDate");

const readTime =
    document.getElementById("articleReadTime");

const image =
    document.getElementById("articleImage");

const imageCredit =
    document.getElementById("articleImageCredit");

const content =
    document.getElementById("articleContent");


// ==========================================
// ARTICLE NOT FOUND
// ==========================================

if (!article) {

    document.title =
        "Article not found — Mantech Media";

    const robots =
        document.createElement("meta");

    robots.name = "robots";
    robots.content = "noindex,follow";
    document.head.appendChild(robots);


    headline.textContent =
        "We couldn't find that story.";


    description.textContent =
        "The article may have been moved, removed or does not exist.";


    category.textContent =
        "MANTECH MEDIA";


    date.textContent =
        "";


    readTime.textContent =
        "";


    image.style.display =
        "none";


    content.innerHTML = `

        <p>

            Try returning to the homepage and
            choosing another story.

        </p>

        <p>

            <a href="../index.html">
                Return to Mantech →
            </a>

        </p>

    `;

}


// ==========================================
// DISPLAY ARTICLE
// ==========================================

else {

    // ==========================================
    // LEGACY URL → CANONICAL STATIC PAGE
    // ==========================================
    // Every published story is pre-rendered at /articles/<id>/ by
    // scripts/build-site.js. Old ?id= links keep working and forward
    // there; GitHub Pages cannot issue server-side redirects.

    window.location.replace(
        `/articles/${encodeURIComponent(article.id)}/`
    );


    // ==========================================
    // PAGE TITLE
    // ==========================================

    document.title =
        `${article.title} — Mantech Media`;

    const canonicalURL =
        new URL(
            `/articles/${encodeURIComponent(article.id)}/`,
            "https://www.mant3chmedia.co.za"
        ).href;

    const canonical =
        document.getElementById("articleCanonical");

    if (canonical) {
        canonical.href = canonicalURL;
    }

    const articleOgUrl =
        document.getElementById("articleOgUrl");

    if (articleOgUrl) {
        articleOgUrl.content = canonicalURL;
    }


    // ==========================================
    // SEO DESCRIPTION
    // ==========================================

    const articleDescription =
        document.getElementById("articleDescription");

    if (articleDescription) {

        articleDescription.setAttribute(
            "content",
            article.description
        );

    }


    // ==========================================
    // OPEN GRAPH TITLE
    // ==========================================

    const articleOgTitle =
        document.getElementById("articleOgTitle");

    if (articleOgTitle) {

        articleOgTitle.setAttribute(
            "content",
            article.title
        );

    }


    // ==========================================
    // OPEN GRAPH DESCRIPTION
    // ==========================================

    const articleOgDescription =
        document.getElementById("articleOgDescription");

    if (articleOgDescription) {

        articleOgDescription.setAttribute(
            "content",
            article.description
        );

    }


    // ==========================================
    // OPEN GRAPH IMAGE
    // ==========================================

    const articleOgImage =
        document.getElementById("articleOgImage");

    const imageURL =
        safeContentURL(article.image)
            ? new URL(
                safeContentURL(article.image),
                "https://www.mant3chmedia.co.za/"
            ).href
            : "https://www.mant3chmedia.co.za/assets/images/og-image.jpg";

    if (articleOgImage) {

        articleOgImage.setAttribute(
            "content",
            imageURL
        );

    }

    const twitterTitle =
        document.getElementById("articleTwitterTitle");

    if (twitterTitle) {
        twitterTitle.content = article.title;
    }

    const twitterDescription =
        document.getElementById("articleTwitterDescription");

    if (twitterDescription) {
        twitterDescription.content = article.description;
    }

    const twitterImage =
        document.getElementById("articleTwitterImage");

    if (twitterImage) {
        twitterImage.content = imageURL;
    }

    const structuredData = {
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        mainEntityOfPage: {
            "@type": "WebPage",
            "@id": canonicalURL
        },
        headline: article.title,
        description: article.description,
        image: [imageURL],
        datePublished: article.date,
        articleSection: article.categoryName,
        author: {
            "@type": "Organization",
            name: "Mantech Media"
        },
        publisher: {
            "@type": "Organization",
            name: "Mantech Media",
            logo: {
                "@type": "ImageObject",
                url: "https://www.mant3chmedia.co.za/assets/icons/lockup-black.png"
            }
        },
        citation: article.content
            .filter(function (block) {
                return block.type === "source";
            })
            .map(function (block) {
                return safeExternalURL(block.url);
            })
            .filter(Boolean)
    };

    const structuredDataElement =
        document.createElement("script");

    structuredDataElement.type =
        "application/ld+json";

    structuredDataElement.textContent =
        JSON.stringify(structuredData).replace(/</g, "\\u003c");

    document.head.appendChild(structuredDataElement);


    // ==========================================
    // ARTICLE HEADER
    // ==========================================

    headline.textContent =
        article.title;


    description.textContent =
        article.description;


    category.textContent =
        article.categoryName;


    category.href =
        `category.html?category=${encodeURIComponent(article.category)}`;


    date.textContent =
        article.date;

    date.dateTime =
        article.date;


    readTime.textContent =
        article.readTime;


    // ==========================================
    // HERO IMAGE
    // ==========================================

    image.src =
        safeContentURL(article.image) ||
        "../assets/images/og-image.jpg";


    image.alt =
        article.imageAlt || article.title;

    if (imageCredit && article.imageCredit) {

        const creditURL =
            safeExternalURL(article.imageCredit.url);

        imageCredit.innerHTML = creditURL
            ? `Image: <a href="${escapeHTML(creditURL)}" target="_blank" rel="noopener noreferrer">${escapeHTML(article.imageCredit.text)}</a>`
            : `Image: ${escapeHTML(article.imageCredit.text)}`;

        const licenceURL =
            safeExternalURL(article.imageCredit.licenceUrl);

        if (article.imageCredit.licence) {
            imageCredit.innerHTML += licenceURL
                ? `, <a href="${escapeHTML(licenceURL)}" target="_blank" rel="noopener noreferrer license">${escapeHTML(article.imageCredit.licence)}</a>`
                : `, ${escapeHTML(article.imageCredit.licence)}`;
        }

    }


    // ==========================================
    // ARTICLE CONTENT
    // ==========================================

    content.innerHTML =
        article.content
            .map(function (block) {

                if (block.type === "heading") {

                    return `
                        <h2>
                            ${escapeHTML(block.text)}
                        </h2>
                    `;

                }

                if (block.type === "source") {

                    const sourceURL =
                        safeExternalURL(block.url);

                    return sourceURL
                        ? `
                            <p class="article-source">
                                Source: <a href="${escapeHTML(sourceURL)}" target="_blank" rel="noopener noreferrer">${escapeHTML(block.text)}</a>
                            </p>
                        `
                        : `
                            <p class="article-source">
                                Source: ${escapeHTML(block.text)}
                            </p>
                        `;

                }


                return `
                    <p>
                        ${escapeHTML(block.text)}
                    </p>
                `;

            })
            .join("");


    // ==========================================
    // RELATED STORIES
    // ==========================================

    const relatedStories =
        articles
            .filter(function (item) {

                return (
                    item.category === article.category &&
                    item.id !== article.id
                );

            })
            .sort(function (a, b) {

                return new Date(b.date) -
                       new Date(a.date);

            })
            .slice(0, 3);


    const relatedContainer =
        document.getElementById(
            "articleRelatedStories"
        );


    if (relatedContainer) {

        if (relatedStories.length === 0) {

            relatedContainer.innerHTML = `
                <p>
                    More stories in this category
                    are coming soon.
                </p>
            `;

        }

        else {

            relatedContainer.innerHTML =
                relatedStories
                    .map(function (item) {

                        return `

                            <article
                                class="article-related-card"
                            >

                                <a
                                    href="article.html?id=${encodeURIComponent(item.id)}"
                                    class="article-related-image"
                                >

                                    <img
                                        src="${escapeHTML(safeContentURL(item.image) || "../assets/images/og-image.jpg")}"
                                        alt="${escapeHTML(item.imageAlt || item.title)}"
                                        loading="lazy"
                                    >

                                </a>


                                <div
                                    class="article-related-content"
                                >

                                    <span>
                                        ${escapeHTML(item.categoryName)}
                                    </span>


                                    <h3>

                                        <a
                                            href="article.html?id=${encodeURIComponent(item.id)}"
                                        >

                                            ${escapeHTML(item.title)}

                                        </a>

                                    </h3>


                                    <time datetime="${escapeHTML(item.date)}">
                                        ${escapeHTML(item.date)}
                                    </time>

                                </div>

                            </article>

                        `;

                    })
                    .join("");

        }

    }


    // ==========================================
    // CATEGORY LINK
    // ==========================================

    const articleRelatedCategory =
        document.getElementById(
            "articleRelatedCategory"
        );


    if (articleRelatedCategory) {

        articleRelatedCategory.href =
            `category.html?category=${encodeURIComponent(article.category)}`;

    }

}