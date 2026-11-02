// ==========================================================
// MAIN.JS — runs on every page (homepage, category, article)
// ==========================================================
// This file handles the things every page shares: today's date
// in the header, the mobile menu, search, and the "Subscribe"
// box. Homepage-only sections (featured story, South Africa
// list, devices list, business list) are also built here, but
// each one checks first that its container exists on the page
// and that articles[] (from data/articles.js) has loaded, so
// this same file is safe to include everywhere.
//
// Story data itself never lives in this file — see
// data/articles.js for that, and read the "HOW TO POST A NEW
// STORY" comment at the top of it if you're adding content.
// ==========================================================

// ==========================================================
// SECURITY HELPER
// ==========================================================
// Search below echoes back whatever the visitor typed (e.g.
// "No stories found for '...'"). escapeHTML() makes sure that
// text can never be interpreted as HTML/JavaScript before it's
// inserted with innerHTML — a basic, standard safeguard.
function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, function (character) {

        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[character];

    });

}

function safeContentURL(value) {

    const url = String(value ?? "").trim();

    if (url === "" || url.startsWith("//")) {
        console.error("Blocked an invalid or unsafe content URL.");
        return "";
    }

    try {

        const parsedURL = new URL(url, document.baseURI);
        const isRelative =
            !/^[a-z][a-z0-9+.-]*:/i.test(url);

        if (
            parsedURL.protocol === "https:" &&
            (!isRelative || parsedURL.origin === window.location.origin)
        ) {
            return url;
        }

        if (
            isRelative &&
            parsedURL.protocol === window.location.protocol &&
            parsedURL.origin === window.location.origin
        ) {
            return url;
        }

    } catch (error) {
        console.error("Could not parse a content URL.");
        return "";
    }

    console.error("Blocked an unsupported content URL protocol.");
    return "";

}

function safeExternalURL(value) {

    try {

        const url = new URL(String(value ?? ""));

        if (url.protocol !== "https:") {
            console.error("Blocked an external article URL without HTTPS.");
            return "";
        }

        return url.href;

    } catch (error) {
        console.error("Could not parse an external article URL.");
        return "";
    }

}

console.log("Mantech Media is running.");


// ==========================================
// CURRENT DATE
// ==========================================

const today = new Date();

const formattedDate = today.toLocaleDateString("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
});

const todayDate =
    document.getElementById("todayDate");

if (todayDate) {

    todayDate.textContent =
        formattedDate;

}

// ==========================================
// HOMEPAGE CONTENT
// ==========================================

const featuredStory =
    document.getElementById("featuredStory");

const latestList =
    document.getElementById("latestList");


if (
    typeof articles !== "undefined"
) {

    // ==========================================
    // SORT ARTICLES
    // NEWEST FIRST
    // ==========================================

    const sortedArticles =
        [...articles].sort(function (a, b) {

            return new Date(b.date) -
                   new Date(a.date);

        });

    const featured =
        articles.find(function (article) {

                    return article.id === "tesla-roadster-flying-claim";

        }) || sortedArticles[0];


    // ==========================================
    // FEATURED STORY
    // ==========================================

    if (
        featuredStory &&
        featured
    ) {


        featuredStory.innerHTML = `

            <a
                href="pages/article.html?id=${encodeURIComponent(featured.id)}"
                class="featured-image"
            >

                <img
                    src="${escapeHTML(safeContentURL(featured.image) || "assets/images/og-image.jpg")}"
                    alt="${escapeHTML(featured.title)}"
                >

            </a>


            <div class="featured-information">

                <div class="story-meta">

                    <span>
                        ${escapeHTML(featured.categoryName)}
                    </span>

                    <span>
                        ${escapeHTML(featured.readTime)}
                    </span>

                </div>


                <h2>

                    <a
                        href="pages/article.html?id=${encodeURIComponent(featured.id)}"
                    >

                        ${escapeHTML(featured.title)}

                    </a>

                </h2>


                <p>

                    ${escapeHTML(featured.description)}

                </p>


                <a
                    href="pages/article.html?id=${encodeURIComponent(featured.id)}"
                    class="text-link"
                >

                    Read story

                    <span>
                        →
                    </span>

                </a>

            </div>

        `;

    }


    // ==========================================
    // LATEST STORIES
    // ==========================================

    if (latestList) {

        const latestArticles =
            sortedArticles
                .filter(function (article) {

                    return article.id !== featured.id;

                })
                .slice(0, 3);


        latestList.innerHTML =
            latestArticles
                .map(function (article) {

                    return `

                        <article class="latest-story">

                            <a
                                href="pages/article.html?id=${encodeURIComponent(article.id)}"
                                class="latest-image"
                            >

                                <img
                                    src="${escapeHTML(safeContentURL(article.image) || "assets/images/og-image.jpg")}"
                                    alt="${escapeHTML(article.title)}"
                                    loading="lazy"
                                >

                            </a>


                            <div class="latest-information">

                                <div class="story-meta">

                                    <span>
                                        ${escapeHTML(article.categoryName)}
                                    </span>

                                    <span>
                                        ${escapeHTML(article.readTime)}
                                    </span>

                                </div>


                                <h3>

                                    <a
                                        href="pages/article.html?id=${encodeURIComponent(article.id)}"
                                    >

                                        ${escapeHTML(article.title)}

                                    </a>

                                </h3>


                                <p>

                                    ${escapeHTML(article.description)}

                                </p>


                                <time datetime="${escapeHTML(article.date)}">
                                    ${escapeHTML(article.date)}
                                </time>

                            </div>

                        </article>

                    `;

                })
                .join("");

    }

}

// ==========================================
// SOUTH AFRICA
// ==========================================

const southAfricaLayout =
    document.getElementById("southAfricaLayout");


if (
    southAfricaLayout &&
    typeof articles !== "undefined"
) {

    const southAfricaArticles =
        articles.filter(function (article) {

            return article.category === "south-africa";

        });


    southAfricaArticles.sort(function (a, b) {

        return new Date(b.date) -
               new Date(a.date);

    });


    if (southAfricaArticles.length > 0) {

        const mainStory =
            southAfricaArticles[0];

        const sideStories =
            southAfricaArticles.slice(1, 4);


        southAfricaLayout.innerHTML = `

            <article class="sa-main-story">

                <a
                    href="pages/article.html?id=${encodeURIComponent(mainStory.id)}"
                    class="sa-image"
                >

                    <img
                        src="${escapeHTML(safeContentURL(mainStory.image) || "assets/images/og-image.jpg")}"
                        alt="${escapeHTML(mainStory.title)}"
                    >

                </a>


                <div class="story-meta">

                    <span>
                        ${escapeHTML(mainStory.categoryName)}
                    </span>

                    <span>
                        ${escapeHTML(mainStory.readTime)}
                    </span>

                </div>


                <h3>

                    <a
                        href="pages/article.html?id=${encodeURIComponent(mainStory.id)}"
                    >

                        ${escapeHTML(mainStory.title)}

                    </a>

                </h3>


                <p>
                    ${escapeHTML(mainStory.description)}
                </p>

            </article>


            <div class="sa-side-stories">

                ${sideStories.map(function (article) {

                    return `

                        <article class="compact-story">

                            <div>

                                <span class="compact-category">

                                    ${escapeHTML(article.categoryName)}

                                </span>


                                <h3>

                                    <a
                                        href="pages/article.html?id=${encodeURIComponent(article.id)}"
                                    >

                                        ${escapeHTML(article.title)}

                                    </a>

                                </h3>

                            </div>


                            <span class="story-arrow">
                                ↗
                            </span>

                        </article>

                    `;

                }).join("")}

            </div>

        `;

    }

}


// ==========================================
// DEVICES
// ==========================================

const deviceLayout =
    document.getElementById("deviceLayout");


if (
    deviceLayout &&
    typeof articles !== "undefined"
) {

    const deviceArticles =
        articles.filter(function (article) {

            return article.category === "devices";

        });


    deviceArticles.sort(function (a, b) {

        return new Date(b.date) -
               new Date(a.date);

    });


    if (deviceArticles.length > 0) {

        const mainDevice =
            deviceArticles[0];

        const sideDevices =
            deviceArticles.slice(1, 3);


        deviceLayout.innerHTML = `

            <article class="device-main">

                <a
                    href="pages/article.html?id=${encodeURIComponent(mainDevice.id)}"
                    class="device-main-image"
                >

                    <img
                        src="${escapeHTML(safeContentURL(mainDevice.image) || "assets/images/og-image.jpg")}"
                        alt="${escapeHTML(mainDevice.title)}"
                    >

                </a>


                <div class="story-meta">

                    <span>
                        ${escapeHTML(mainDevice.categoryName)}
                    </span>

                </div>


                <h3>

                    <a
                        href="pages/article.html?id=${encodeURIComponent(mainDevice.id)}"
                    >

                        ${escapeHTML(mainDevice.title)}

                    </a>

                </h3>

            </article>


            <div class="device-side">

                ${sideDevices.map(function (article) {

                    return `

                        <article class="device-small">

                            <a
                                href="pages/article.html?id=${encodeURIComponent(article.id)}"
                            >

                                <img
                                    src="${escapeHTML(safeContentURL(article.image) || "assets/images/og-image.jpg")}"
                                    alt="${escapeHTML(article.title)}"
                                    loading="lazy"
                                >

                            </a>


                            <div>

                                <span>
                                    ${escapeHTML(article.categoryName)}
                                </span>


                                <h3>

                                    <a
                                        href="pages/article.html?id=${encodeURIComponent(article.id)}"
                                    >

                                        ${escapeHTML(article.title)}

                                    </a>

                                </h3>

                            </div>

                        </article>

                    `;

                }).join("")}

            </div>

        `;

    }

}


// ==========================================
// BUSINESS
// ==========================================

const businessStories =
    document.getElementById("businessStories");


if (
    businessStories &&
    typeof articles !== "undefined"
) {

    const businessArticles =
        articles.filter(function (article) {

            return article.category === "business";

        });


    businessArticles.sort(function (a, b) {

        return new Date(b.date) -
               new Date(a.date);

    });


    // The grid holds 3 slots. We fill 2 with real business stories
    // and reserve the last one for a quiet Mantech Studio mention —
    // same card style as the stories around it, just a different
    // destination. This is the site's one subtle, native "ad" slot.
    businessStories.innerHTML =
        businessArticles
            .slice(0, 2)
            .map(function (article) {

                return `

                    <article>

                        <span>
                            ${escapeHTML(article.categoryName)}
                        </span>


                        <h3>

                            <a
                                href="pages/article.html?id=${encodeURIComponent(article.id)}"
                            >

                                ${escapeHTML(article.title)}

                            </a>

                        </h3>


                        <a
                            href="pages/article.html?id=${encodeURIComponent(article.id)}"
                            class="text-link"
                        >

                            Read story →

                        </a>

                    </article>

                `;

            })
            .join("")

        +

        `
            <article class="studio-promo-card">

                <span>
                    Mantech Studio
                </span>


                <h3>

                    <a href="pages/studio.html">

                        Need a website, product or IT
                        support? That's us too.

                    </a>

                </h3>


                <a
                    href="pages/studio.html"
                    class="text-link"
                >

                    See our work →

                </a>

            </article>
        `;

}


// ==========================================
// MOBILE MENU
// ==========================================

const menuButton =
    document.getElementById("menuButton");

const mobileNavigation =
    document.getElementById("mobileNavigation");


if (menuButton && mobileNavigation) {

    menuButton.addEventListener(
        "click",
        function () {

            mobileNavigation.classList.toggle("active");

            const isOpen =
                mobileNavigation.classList.contains("active");

            menuButton.setAttribute(
                "aria-expanded",
                isOpen
            );

        }
    );

}


// ==========================================
// SEARCH
// ==========================================

const searchButton =
    document.getElementById("searchButton");

const searchOverlay =
    document.getElementById("searchOverlay");

const closeSearch =
    document.getElementById("closeSearch");

const searchInput =
    document.getElementById("searchInput");

const searchResults =
    document.getElementById("searchResults");


// ==========================================
// OPEN SEARCH
// ==========================================

if (searchButton && searchOverlay) {

    searchButton.addEventListener(
        "click",
        function () {

            searchOverlay.classList.add("active");

            document.body.classList.add("search-open");


            setTimeout(function () {

                if (searchInput) {

                    searchInput.focus();

                }

            }, 100);

        }
    );

}


// ==========================================
// CLOSE SEARCH
// ==========================================

function closeSearchOverlay() {

    if (searchOverlay) {

        searchOverlay.classList.remove("active");

    }

    document.body.classList.remove("search-open");

}


if (closeSearch) {

    closeSearch.addEventListener(
        "click",
        function () {

            closeSearchOverlay();

        }
    );

}


// ==========================================
// ESCAPE KEY CLOSES SEARCH
// ==========================================

document.addEventListener(
    "keydown",
    function (event) {

        if (event.key === "Escape") {

            closeSearchOverlay();

        }

    }
);


// ==========================================
// SEARCH
// ==========================================

function performSearch() {

    if (
        !searchInput ||
        !searchResults
    ) {

        return;

    }


    const searchTerm =
        searchInput.value
            .toLowerCase()
            .trim();


    if (searchTerm === "") {

        searchResults.innerHTML = `

            <p>
                Start typing to search Mantech.
            </p>

        `;

        return;

    }


    if (
        typeof articles === "undefined"
    ) {

        searchResults.innerHTML = `

            <div class="no-search-results">

                <h3>
                    Search unavailable
                </h3>

                <p>
                    Our stories could not be loaded.
                </p>

            </div>

        `;

        return;

    }


    const matchingStories =
        articles.filter(
            function (article) {

                return (

                    article.title
                        .toLowerCase()
                        .includes(searchTerm)

                    ||

                    article.categoryName
                        .toLowerCase()
                        .includes(searchTerm)

                    ||

                    article.description
                        .toLowerCase()
                        .includes(searchTerm)

                );

            }
        );


    if (
        matchingStories.length === 0
    ) {

        searchResults.innerHTML = `

            <div class="no-search-results">

                <h3>
                    No stories found
                </h3>

                <p>
                    We couldn't find anything matching
                    "${escapeHTML(searchInput.value)}".
                </p>

            </div>

        `;

        return;

    }


    searchResults.innerHTML =
        matchingStories
            .map(
                function (article) {

                    return `

                        <a
                            href="pages/article.html?id=${encodeURIComponent(article.id)}"
                            class="search-result"
                        >

                            <div class="search-result-category">

                                ${escapeHTML(article.categoryName)}

                            </div>


                            <h3>

                                ${escapeHTML(article.title)}

                            </h3>


                            <p>

                                ${escapeHTML(article.description)}

                            </p>


                            <div class="search-result-meta">

                                ${escapeHTML(article.date)}

                            </div>

                        </a>

                    `;

                }
            )
            .join("");

}


if (searchInput) {

    searchInput.addEventListener(
        "input",
        function () {

            performSearch();

        }
    );

}

// ==========================================================
// Load MailerLite only on pages that contain its embedded signup form.
const mailerLiteMount =
    document.querySelector(".ml-embedded");

if (mailerLiteMount) {

    const mailerLiteSubscribedKey =
        "mantechMailerLiteSubscribed";

    const newsletterSection =
        mailerLiteMount.closest(".newsletter-inner");

    const newsletterConsent =
        newsletterSection?.querySelector(".newsletter-consent");

    const newsletterSubscribedStatus =
        newsletterSection?.querySelector(".newsletter-subscribed");

    const showNewsletterFormButton =
        newsletterSection?.querySelector(".newsletter-reset");

    function showSubscribedState() {

        mailerLiteMount.hidden = true;

        if (newsletterConsent) {
            newsletterConsent.hidden = true;
        }

        if (newsletterSubscribedStatus) {
            newsletterSubscribedStatus.hidden = false;
        }

        try {
            localStorage.setItem(mailerLiteSubscribedKey, "true");
        } catch {
            // The form still hides for this visit when storage is unavailable.
        }

        successObserver.disconnect();

    }

    const successObserver =
        new MutationObserver(function () {

            const successPanel =
                mailerLiteMount.querySelector(".ml-form-successBody");

            if (
                successPanel &&
                getComputedStyle(successPanel).display !== "none"
            ) {
                showSubscribedState();
            }

        });

    function loadMailerLiteForm() {

        if (mailerLiteMount.dataset.mailerLiteLoaded === "true") {
            return;
        }

        mailerLiteMount.dataset.mailerLiteLoaded = "true";

        window.ml = window.ml || function () {
            (window.ml.q = window.ml.q || []).push(arguments);
        };

        window.ml("account", "2709829");

        const mailerLiteScript =
            document.createElement("script");

        mailerLiteScript.src =
            "https://assets.mailerlite.com/js/universal.js";

        mailerLiteScript.async = true;

        document.head.appendChild(mailerLiteScript);

    }

    let alreadySubscribed = false;

    try {
        alreadySubscribed =
            localStorage.getItem(mailerLiteSubscribedKey) === "true";
    } catch {
        alreadySubscribed = false;
    }

    if (alreadySubscribed) {

        mailerLiteMount.hidden = true;

        if (newsletterConsent) {
            newsletterConsent.hidden = true;
        }

        if (newsletterSubscribedStatus) {
            newsletterSubscribedStatus.hidden = false;
        }

    } else {

        successObserver.observe(
            mailerLiteMount,
            {
                attributes: true,
                attributeFilter: ["class", "style"],
                childList: true,
                subtree: true
            }
        );

        loadMailerLiteForm();

    }

    if (showNewsletterFormButton) {

        showNewsletterFormButton.addEventListener(
            "click",
            function () {

                try {
                    localStorage.removeItem(mailerLiteSubscribedKey);
                } catch {
                    // The current page can still reveal the form.
                }

                if (newsletterSubscribedStatus) {
                    newsletterSubscribedStatus.hidden = true;
                }

                if (newsletterConsent) {
                    newsletterConsent.hidden = false;
                }

                mailerLiteMount.hidden = false;
                loadMailerLiteForm();

            }
        );

    }

}
