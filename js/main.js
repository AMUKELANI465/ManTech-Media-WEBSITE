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
// The homepage sections (lead story, Trending Now, Football, Latest, South
// Africa, the topic desks and Business) are pre-rendered into index.html by
// scripts/build-site.js, so they work without JavaScript.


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
                            href="/articles/${encodeURIComponent(article.id)}/"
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
// NEWSLETTER SIGNUP (MailerLite)
// ==========================================================
// The form posts to the subscribe endpoint of the MailerLite embedded form
// "UE3dbl" (the form's action attribute). No MailerLite script is loaded:
// the request is made here, so the site's Content-Security-Policy can stay
// strict ('self' scripts only) and the visitor sees exactly what MailerLite
// answered. MailerLite returns HTTP 200 for both outcomes, so success means
// {"success": true} in the response body and nothing else. The list uses
// double opt-in: a successful request sends a confirmation email.
// Without JavaScript the form still submits directly to MailerLite.
document.querySelectorAll("form[data-newsletter-form]").forEach(function (form) {

    const section = form.closest(".newsletter-inner") || form.parentElement;
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector(".newsletter-status");
    const consent = section.querySelector(".newsletter-consent");
    const done = section.querySelector(".newsletter-done");
    const reset = section.querySelector(".newsletter-reset");
    const buttonLabel = button.textContent;
    const storageKey = "mantechNewsletterPending";
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    let busy = false;

    form.noValidate = true;

    function setStatus(state, message) {
        status.dataset.state = state;
        status.textContent = message;
    }

    function showDone(focus) {
        form.hidden = true;
        if (consent) { consent.hidden = true; }
        if (done) {
            done.hidden = false;
            if (focus) { done.focus(); }
        }
    }

    function showForm() {
        form.hidden = false;
        if (consent) { consent.hidden = false; }
        if (done) { done.hidden = true; }
        setStatus("", "");
        input.value = "";
        input.removeAttribute("aria-invalid");
        input.focus();
    }

    function setBusy(value) {
        busy = value;
        button.disabled = value;
        form.setAttribute("aria-busy", value ? "true" : "false");
        button.textContent = value ? "Subscribing…" : buttonLabel;
    }

    // A visitor who signed up on this device sees the reminder to confirm
    // instead of the form. This is only a local note; MailerLite holds the list.
    try {
        if (localStorage.getItem(storageKey) === "true") {
            showDone(false);
        }
    } catch {
        // Storage unavailable: show the form.
    }

    input.addEventListener("input", function () {
        if (input.getAttribute("aria-invalid") === "true" && emailPattern.test(input.value.trim())) {
            input.removeAttribute("aria-invalid");
            setStatus("", "");
        }
    });

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (busy) {
            return;
        }

        const email = input.value.trim();
        input.value = email;

        if (!email || !emailPattern.test(email) || !input.checkValidity()) {
            input.setAttribute("aria-invalid", "true");
            setStatus("error", email ? "That doesn't look like a complete email address. Check it and try again." : "Enter your email address to subscribe.");
            input.focus();
            return;
        }

        input.removeAttribute("aria-invalid");
        setBusy(true);
        setStatus("pending", "Sending your signup to MailerLite…");

        const controller = new AbortController();
        const timer = setTimeout(function () { controller.abort(); }, 15000);

        try {
            const response = await fetch(form.action, {
                method: "POST",
                body: new FormData(form),
                headers: { Accept: "application/json" },
                credentials: "omit",
                referrerPolicy: "strict-origin-when-cross-origin",
                signal: controller.signal
            });

            let result = null;
            try {
                result = await response.json();
            } catch {
                result = null;
            }

            if (response.ok && result && result.success === true) {
                try {
                    localStorage.setItem(storageKey, "true");
                } catch {
                    // The confirmation message still shows for this visit.
                }
                setStatus("success", "");
                showDone(true);
                return;
            }

            const fieldErrors = result && result.errors && result.errors.fields;
            const emailError = fieldErrors && Array.isArray(fieldErrors.email) ? fieldErrors.email[0] : "";

            if (emailError) {
                input.setAttribute("aria-invalid", "true");
                setStatus("error", `MailerLite didn't accept that address: ${emailError}`);
                input.focus();
            } else if (response.status === 429) {
                setStatus("error", "Too many signup attempts. Please wait a minute and try again.");
            } else {
                setStatus("error", "The signup wasn't accepted. Please try again in a moment.");
            }

        } catch (error) {
            setStatus("error", error && error.name === "AbortError"
                ? "The newsletter service took too long to answer. Please try again."
                : "We couldn't reach the newsletter service. Check your connection and try again.");
        } finally {
            clearTimeout(timer);
            setBusy(false);
        }

    });

    if (reset) {
        reset.addEventListener("click", function () {
            try {
                localStorage.removeItem(storageKey);
            } catch {
                // Nothing stored.
            }
            showForm();
        });
    }

});


// ==========================================================
// BROKEN-IMAGE FALLBACK
// ==========================================================
// Story images may be hosted by publishers or image providers. If one fails
// to load, swap in the Mantech placeholder once instead of showing a broken
// image. (Inline onerror handlers are blocked by the page CSP.)
// A YouTube thumbnail can also arrive as a small grey "not found" image
// rather than an error; images with data-min-width treat that as a failure.
// data-fallback-class swaps the class with the source (for example, removing
// the letterbox crop when a video thumbnail falls back to the story photo).
function applyImageFallback(image) {

    if (image.dataset.fallbackApplied === "true") {
        return;
    }

    image.dataset.fallbackApplied = "true";

    if (image.dataset.fallbackClass !== undefined) {
        image.className = image.dataset.fallbackClass;
    }

    image.src =
        image.dataset.fallback || "/assets/images/og-image.jpg";

}

function checkImageWidth(image) {

    const minimum =
        Number(image.dataset.minWidth || 0);

    if (minimum && image.naturalWidth && image.naturalWidth < minimum) {
        applyImageFallback(image);
    }

}

document.querySelectorAll("img[data-min-width]").forEach(function (image) {
    if (image.complete) {
        checkImageWidth(image);
    }
});

document.addEventListener(
    "load",
    function (event) {
        if (event.target instanceof HTMLImageElement) {
            checkImageWidth(event.target);
        }
    },
    true
);

document.addEventListener(
    "error",
    function (event) {

        if (event.target instanceof HTMLImageElement) {
            applyImageFallback(event.target);
        }

    },
    true
);


// ==========================================================
// VIDEO EMBEDS (click to load)
// ==========================================================
// Article videos are official publisher uploads embedded from YouTube.
// Nothing loads from YouTube until the reader presses play. The iframe URL
// is built only from a validated 11-character YouTube video ID; no other
// iframe source is ever inserted.
document.querySelectorAll(".article-video[data-youtube-id]").forEach(function (figure) {

    const videoId =
        figure.dataset.youtubeId || "";

    const playButton =
        figure.querySelector(".article-video-play");

    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || !playButton) {
        return;
    }

    // The control is a link to YouTube (the no-JavaScript fallback); with
    // JavaScript it loads the privacy-enhanced embed in place instead.
    playButton.addEventListener("click", function (event) {

        event.preventDefault();

        const iframe =
            document.createElement("iframe");

        iframe.src =
            `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;

        iframe.title =
            figure.dataset.videoTitle || "Embedded video";

        iframe.allow =
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";

        iframe.allowFullscreen = true;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";
        iframe.loading = "lazy";

        playButton.replaceWith(iframe);
        iframe.focus();

    });

});


// ==========================================================
// NEW BOOK DROP-UP
// ==========================================================
// The build puts an advert for the newest Library book at the bottom of
// news pages (hidden until this runs). It rises a moment after the page
// opens. The handle drops it down to a slim tab so reading carries on, and
// lifts it back up. Once someone drops it down, it stays down on later pages
// (remembered for that book on this device only).
(function () {

    const dropup = document.getElementById("bookDropup");
    const handle = document.getElementById("bookDropupHandle");

    if (!dropup || !handle) {
        return;
    }

    const storageKey = `mantech-dropup-${dropup.dataset.dropup || "book"}`;
    const actionLabel = handle.querySelector("[data-dropup-action]");
    const panel = document.getElementById("bookDropupPanel");

    function remembered() {
        try {
            return localStorage.getItem(storageKey) === "down";
        } catch {
            return false;
        }
    }

    function remember(down) {
        try {
            if (down) {
                localStorage.setItem(storageKey, "down");
            } else {
                localStorage.removeItem(storageKey);
            }
        } catch {
            // Private browsing: the choice lasts for this page only.
        }
    }

    function setOpen(open) {
        dropup.classList.toggle("is-open", open);
        handle.setAttribute("aria-expanded", open ? "true" : "false");
        if (panel) {
            // Off screen when dropped down: keep its links out of the Tab order.
            panel.inert = !open;
        }
        if (actionLabel) {
            actionLabel.textContent = open ? "Hide this advert" : "Show the new book";
        }
    }

    handle.addEventListener("click", function () {
        const open = !dropup.classList.contains("is-open");
        setOpen(open);
        remember(!open);
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && dropup.classList.contains("is-open") && dropup.contains(document.activeElement)) {
            setOpen(false);
            remember(true);
        }
    });

    // Start as the slim tab; rise after a short pause unless it was dropped down before.
    setOpen(false);
    dropup.hidden = false;

    if (!remembered()) {
        window.setTimeout(function () {
            setOpen(true);
        }, 2500);
    }

})();
