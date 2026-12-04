// ==========================================================
// CATEGORY.JS — runs only on pages/category.html
// ==========================================================
// Reads ?category= from the URL (e.g. category.html?category=apple),
// looks up that category's title/description, and lists every
// story from articles[] (data/articles.js) that belongs to it,
// newest first. Nothing here needs editing to add a new story —
// new articles appear automatically as long as their "category"
// field matches one of the five keys used across the site.
// ==========================================================

console.log("Mantech category page is running.");


// ==========================================
// GET CATEGORY
// ==========================================

const parameters =
    new URLSearchParams(window.location.search);

const categoryName =
    parameters.get("category");


// ==========================================
// PAGE ELEMENTS
// ==========================================

const categoryTitle =
    document.getElementById("categoryTitle");

const categoryDescription =
    document.getElementById("categoryDescription");

const categoryStories =
    document.getElementById("categoryStories");


// ==========================================
// CATEGORY INFORMATION
// ==========================================

const categories = Object.assign(Object.create(null), {

    news: {
        title: "News",
        description:
            "The latest stories shaping technology, business and the digital world."
    },

    apple: {
        title: "Apple",
        description:
            "Apple, its ecosystem, products, software and the technology shaping its future."
    },

    devices: {
        title: "Devices",
        description:
            "The latest smartphones, computers, wearables and technology devices."
    },

    business: {
        title: "Business",
        description:
            "Technology, companies, startups, money and the business behind the digital economy."
    },

    "south-africa": {
        title: "South Africa",
        description:
            "Technology, innovation and the digital economy shaping South Africa."
    }

});


// ==========================================
// FIND CATEGORY
// ==========================================

// Known categories with published stories have a pre-rendered page at
// /category/<slug>/ (scripts/build-site.js). Forward old ?category= links.
if (
    typeof getCategory === "function" &&
    typeof articleInCategory === "function" &&
    getCategory(categoryName) &&
    articles.some(function (article) {
        return articleInCategory(article, categoryName);
    })
) {
    window.location.replace(`/category/${encodeURIComponent(categoryName)}/`);
}

const selectedCategory =
    Object.prototype.hasOwnProperty.call(categories, categoryName)
        ? categories[categoryName]
        : null;


// ==========================================
// CATEGORY NOT FOUND
// ==========================================

if (!selectedCategory) {

    categoryTitle.textContent =
        "Category not found";

    categoryDescription.textContent =
        "We couldn't find the category you're looking for.";

    categoryStories.innerHTML = `

        <div class="category-empty">

            <p>
                Try choosing another category.
            </p>

            <a href="../index.html">
                Return home →
            </a>

        </div>

    `;

    const robots =
        document.createElement("meta");

    robots.name = "robots";
    robots.content = "noindex,follow";
    document.head.appendChild(robots);

} else {


    // ==========================================
    // UPDATE PAGE
    // ==========================================

    categoryTitle.textContent =
        selectedCategory.title;


    categoryDescription.textContent =
        selectedCategory.description;


    document.title =
        `${selectedCategory.title} — Mantech Media`;

    const pageDescription =
        `${selectedCategory.description} Read the latest ${selectedCategory.title} stories from Mantech Media.`;

    const descriptionMeta =
        document.getElementById("pageDescription");

    if (descriptionMeta) {
        descriptionMeta.content = pageDescription;
    }

    const canonicalURL =
        new URL(
            `/category/${encodeURIComponent(categoryName)}/`,
            "https://www.mant3chmedia.co.za"
        ).href;

    const canonical =
        document.getElementById("categoryCanonical");

    if (canonical) {
        canonical.href = canonicalURL;
    }

    const categoryOgUrl =
        document.getElementById("categoryOgUrl");

    if (categoryOgUrl) {
        categoryOgUrl.content = canonicalURL;
    }

    [
        "categoryOgTitle",
        "categoryTwitterTitle"
    ].forEach(function (id) {

        const element = document.getElementById(id);

        if (element) {
            element.content = `${selectedCategory.title} — Mantech Media`;
        }

    });

    [
        "categoryOgDescription",
        "categoryTwitterDescription"
    ].forEach(function (id) {

        const element = document.getElementById(id);

        if (element) {
            element.content = pageDescription;
        }

    });


    // ==========================================
    // FIND ARTICLES
    // ==========================================

    let filteredArticles =
        articles.filter(function (article) {

            return (
                article.category === categoryName
            );

        });


    // ==========================================
    // SORT NEWEST FIRST
    // ==========================================

    filteredArticles.sort(function (a, b) {

        return new Date(b.date) -
               new Date(a.date);

    });


    // ==========================================
    // NO STORIES
    // ==========================================

    if (filteredArticles.length === 0) {

        const emptyRobots =
            document.createElement("meta");

        emptyRobots.name = "robots";
        emptyRobots.content = "noindex,follow";
        document.head.appendChild(emptyRobots);

        categoryStories.innerHTML = `

            <div class="category-empty">

                <h2>
                    No stories yet.
                </h2>

                <p>
                    We're working on stories for this category.
                </p>

            </div>

        `;

    } else {


        // ==========================================
        // DISPLAY ARTICLES
        // ==========================================

        categoryStories.innerHTML =
            filteredArticles.map(function (article) {

                return `

                    <article class="category-card">

                        <a
                            href="article.html?id=${encodeURIComponent(article.id)}"
                            class="category-card-image"
                        >

                            <img
                                src="${escapeHTML(safeContentURL(article.image) || "../assets/images/og-image.jpg")}"
                                alt="${escapeHTML(article.imageAlt || article.title)}"
                                loading="lazy"
                            >

                        </a>


                        <div class="category-card-content">

                            <span class="category-card-category">

                                ${escapeHTML(article.categoryName)}

                            </span>


                            <h2>

                                <a
                                    href="article.html?id=${encodeURIComponent(article.id)}"
                                >

                                    ${escapeHTML(article.title)}

                                </a>

                            </h2>


                            <p>

                                ${escapeHTML(article.description)}

                            </p>


                            <div class="category-card-meta">

                                <time datetime="${escapeHTML(article.date)}">
                                    ${escapeHTML(article.date)}
                                </time>

                                <span>
                                    ${escapeHTML(article.readTime)}
                                </span>

                            </div>

                        </div>

                    </article>

                `;

            }).join("");

    }

}