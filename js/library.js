// ==========================================================
// LIBRARY.JS — the Mantech Media Library (/library/ pages only)
// ==========================================================
// The pages are pre-rendered by scripts/build-site.js and work without
// JavaScript. This file adds:
//   1. Search, category/price filters and sorting on the storefront
//      (shareable as /library/?q=...&category=...&price=...&sort=...).
//   2. The sample-page viewer on publication pages.
//   3. The "Copy link" share button, and the mobile buy bar.
//   4. The online reader: checks the PDF exists, shows loading and error
//      states, and on phones hands the PDF to the device's own viewer
//      (most mobile browsers cannot show a PDF inside a page).
//   5. Paystack checkout on "Buy" buttons (when the shop API is set).
//   6. The order page: confirms the payment and shows the download.
// ==========================================================

"use strict";

(function () {

    // ------------------------------------------------------
    // 1. Storefront search, filters and sorting
    // ------------------------------------------------------

    const catalogue = document.querySelector("[data-library-catalogue]");

    if (catalogue) {

        const searchForm = document.querySelector("[data-library-search]");
        const input = document.querySelector("#librarySearch");
        const filters = catalogue.querySelector("[data-library-filters]");
        const grid = catalogue.querySelector("[data-library-grid]");
        const items = Array.from(catalogue.querySelectorAll("[data-library-item]"));
        const original = items.slice();
        const count = catalogue.querySelector("[data-library-count]");
        const heading = catalogue.querySelector("[data-library-heading]");
        const empty = catalogue.querySelector("[data-library-empty]");
        const reset = catalogue.querySelector("[data-library-reset]");
        const sortWrap = catalogue.querySelector("[data-library-sort-wrap]");
        const sort = catalogue.querySelector("[data-library-sort]");
        const sorts = ["", "price-asc", "price-desc", "title"];
        const state = { q: "", category: "", price: "", sort: "" };

        const params = new URLSearchParams(window.location.search);
        state.q = (params.get("q") || "").slice(0, 80);
        state.category = params.get("category") || "";
        state.price = params.get("price") || "";
        state.sort = sorts.includes(params.get("sort")) ? params.get("sort") : "";

        const buttons = function (name) {
            return Array.from(catalogue.querySelectorAll(`[data-filter-${name}]`));
        };

        const label = function (name, value) {
            const button = buttons(name).find(function (item) {
                return item.getAttribute(`data-filter-${name}`) === value;
            });
            return button ? button.querySelector("span").textContent : "";
        };

        // Ignore filters that do not exist on this page (an old shared link).
        ["category", "price"].forEach(function (name) {
            if (state[name] && !label(name, state[name])) {
                state[name] = "";
            }
        });

        const words = function (text) {
            return text.toLowerCase().split(/\s+/).filter(Boolean);
        };

        const plural = function (number) {
            return `${number} ${number === 1 ? "publication" : "publications"}`;
        };

        const order = function () {
            const sorted = original.slice();
            if (state.sort === "price-asc" || state.sort === "price-desc") {
                const direction = state.sort === "price-asc" ? 1 : -1;
                sorted.sort(function (a, b) {
                    return direction * (Number(a.dataset.amount) - Number(b.dataset.amount)) ||
                        original.indexOf(a) - original.indexOf(b);
                });
            } else if (state.sort === "title") {
                sorted.sort(function (a, b) {
                    return (a.dataset.title || "").localeCompare(b.dataset.title || "");
                });
            }
            sorted.forEach(function (item) {
                grid.appendChild(item);
            });
        };

        const apply = function (updateURL) {
            const terms = words(state.q);
            let shown = 0;

            items.forEach(function (item) {
                const haystack = item.dataset.search || "";
                const match =
                    (!state.category || item.dataset.category === state.category) &&
                    (!state.price || item.dataset.price === state.price) &&
                    terms.every(function (term) {
                        return haystack.includes(term);
                    });
                item.hidden = !match;
                if (match) {
                    shown += 1;
                }
            });
            order();

            ["category", "price"].forEach(function (name) {
                buttons(name).forEach(function (button) {
                    button.setAttribute("aria-pressed", String(button.getAttribute(`data-filter-${name}`) === state[name]));
                });
            });

            if (heading) {
                let title = state.category ? label("category", state.category) : "All publications";
                if (state.price === "free") {
                    title = state.category ? `Free ${title.toLowerCase()}` : "Free editions";
                }
                if (state.price === "paid") {
                    title = state.category ? `Paid ${title.toLowerCase()}` : "Paid editions";
                }
                heading.textContent = state.q ? `Results for “${state.q}”` : title;
            }

            const filtered = Boolean(state.q || state.category || state.price);
            if (count) {
                count.textContent = filtered ? `${shown} of ${plural(items.length)}` : plural(items.length);
            }
            if (empty) {
                empty.hidden = shown !== 0;
            }
            if (sort) {
                sort.value = state.sort;
            }

            if (updateURL) {
                const next = new URLSearchParams();
                if (state.q) { next.set("q", state.q); }
                if (state.category) { next.set("category", state.category); }
                if (state.price) { next.set("price", state.price); }
                if (state.sort) { next.set("sort", state.sort); }
                const query = next.toString();
                window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
            }
        };

        const showResults = function () {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            catalogue.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        };

        // The controls only work with JavaScript, so they are shown by it.
        if (filters) {
            filters.hidden = false;
        }
        if (sortWrap) {
            sortWrap.hidden = false;
        }

        if (searchForm) {
            searchForm.hidden = false;
            searchForm.addEventListener("submit", function (event) {
                event.preventDefault();
                showResults();
            });
        }

        if (input) {
            input.value = state.q;
            input.addEventListener("input", function () {
                state.q = input.value.trim().slice(0, 80);
                apply(true);
            });
        }

        if (sort) {
            sort.addEventListener("change", function () {
                state.sort = sorts.includes(sort.value) ? sort.value : "";
                apply(true);
            });
        }

        ["category", "price"].forEach(function (name) {
            buttons(name).forEach(function (button) {
                button.addEventListener("click", function () {
                    state[name] = button.getAttribute(`data-filter-${name}`) || "";
                    apply(true);
                });
            });
        });

        // "Shop by category" tiles filter in place instead of reloading.
        document.querySelectorAll("[data-category-link]").forEach(function (link) {
            link.addEventListener("click", function (event) {
                const value = link.getAttribute("data-category-link");
                if (!label("category", value)) {
                    return;
                }
                event.preventDefault();
                state.category = value;
                apply(true);
                showResults();
            });
        });

        if (reset) {
            reset.addEventListener("click", function () {
                state.q = "";
                state.category = "";
                state.price = "";
                if (input) {
                    input.value = "";
                    input.focus();
                }
                apply(true);
            });
        }

        apply(false);
    }


    // ------------------------------------------------------
    // 2. Sample-page viewer
    // ------------------------------------------------------

    const gallery = document.querySelector("[data-sample-gallery]");
    const viewer = document.querySelector("[data-sample-viewer]");

    if (gallery && viewer && typeof viewer.showModal === "function") {

        const links = Array.from(gallery.querySelectorAll("[data-sample-index]"));
        const image = viewer.querySelector("[data-sample-image]");
        const caption = viewer.querySelector("[data-sample-caption]");
        const position = viewer.querySelector("[data-sample-position]");
        const previous = viewer.querySelector("[data-sample-prev]");
        const next = viewer.querySelector("[data-sample-next]");
        let current = 0;

        const show = function (index) {
            current = (index + links.length) % links.length;
            const link = links[current];
            const thumbnail = link.querySelector("img");
            image.src = link.getAttribute("href");
            image.alt = thumbnail ? thumbnail.alt : "";
            caption.textContent = link.dataset.caption || "";
            caption.hidden = !link.dataset.caption;
            position.textContent = `Sample page ${current + 1} of ${links.length}`;
            previous.hidden = links.length < 2;
            next.hidden = links.length < 2;
        };

        links.forEach(function (link, index) {
            link.addEventListener("click", function (event) {
                event.preventDefault();
                show(index);
                viewer.showModal();
            });
        });

        previous.addEventListener("click", function () { show(current - 1); });
        next.addEventListener("click", function () { show(current + 1); });
        viewer.querySelector("[data-sample-close]").addEventListener("click", function () {
            viewer.close();
        });

        viewer.addEventListener("keydown", function (event) {
            if (event.key === "ArrowLeft") { show(current - 1); }
            if (event.key === "ArrowRight") { show(current + 1); }
        });

        // A click on the backdrop (outside the dialog's box) closes it.
        viewer.addEventListener("click", function (event) {
            if (event.target === viewer) {
                viewer.close();
            }
        });

        viewer.addEventListener("close", function () {
            const link = links[current];
            if (link) {
                link.focus();
            }
        });
    }


    // ------------------------------------------------------
    // 3. Copy link
    // ------------------------------------------------------

    document.querySelectorAll("[data-copy-link]").forEach(function (button) {

        if (!navigator.clipboard || !window.isSecureContext) {
            return;
        }

        const status = button.parentElement.querySelector("[data-copy-status]");
        button.hidden = false;

        button.addEventListener("click", function () {
            navigator.clipboard.writeText(button.dataset.copyLink).then(function () {
                if (status) { status.textContent = "Link copied."; }
            }, function () {
                if (status) { status.textContent = "Could not copy the link. Copy it from the address bar."; }
            });
        });
    });


    // ------------------------------------------------------
    // 3b. Mobile buy bar: shown once the buy box has scrolled away
    // ------------------------------------------------------

    const sticky = document.querySelector("[data-pdp-sticky]");
    const buyBox = document.querySelector("[data-pdp-buy]");

    if (sticky && buyBox && "IntersectionObserver" in window) {
        const observer = new IntersectionObserver(function (entries) {
            const away = entries[0].boundingClientRect.bottom < 0;
            sticky.classList.toggle("is-visible", away);
            sticky.setAttribute("aria-hidden", String(!away));
            sticky.querySelectorAll("a").forEach(function (link) {
                link.tabIndex = away ? 0 : -1;
            });
        });
        observer.observe(buyBox);
    }

    // ------------------------------------------------------
    // 4. Online reader
    // ------------------------------------------------------

    const reader = document.querySelector("[data-pdf-reader]");

    if (reader) {

        const stage = reader.querySelector("[data-reader-stage]");
        const pdf = reader.dataset.pdf || "";
        const states = Array.from(reader.querySelectorAll("[data-reader-state]"));
        const retry = reader.querySelector("[data-reader-retry]");
        let frame = null;

        const setState = function (name) {
            states.forEach(function (element) {
                element.hidden = element.dataset.readerState !== name;
            });
            reader.dataset.state = name;
        };

        // Only a same-site PDF under /assets/library/ is ever framed.
        const safePDF = function () {
            try {
                const url = new URL(pdf, window.location.href);
                return url.origin === window.location.origin &&
                    url.pathname.startsWith("/assets/library/") &&
                    url.pathname.toLowerCase().endsWith(".pdf")
                    ? url.pathname
                    : "";
            } catch {
                return "";
            }
        };

        // Phones and most tablets cannot show a PDF inside a page (Android
        // browsers download it; iOS shows only the first page), so they get
        // the device's own PDF viewer instead.
        const prefersNativeViewer = function () {
            const small = window.matchMedia("(max-width: 900px)").matches;
            const touch = window.matchMedia("(pointer: coarse)").matches;
            return navigator.pdfViewerEnabled === false || (small && touch);
        };

        const load = function () {
            const path = safePDF();
            if (frame) {
                frame.remove();
                frame = null;
            }
            setState("loading");

            if (!path) {
                setState("error");
                return;
            }

            const controller = new AbortController();
            const timer = window.setTimeout(function () { controller.abort(); }, 15000);

            fetch(path, { method: "HEAD", cache: "no-store", signal: controller.signal })
                .then(function (response) {
                    window.clearTimeout(timer);
                    const type = response.headers.get("content-type") || "";
                    if (!response.ok || (type && !type.includes("pdf") && !type.includes("octet-stream"))) {
                        throw new Error(`unexpected response ${response.status} ${type}`);
                    }

                    if (prefersNativeViewer()) {
                        setState("native");
                        return;
                    }

                    frame = document.createElement("iframe");
                    frame.className = "reader-frame";
                    frame.title = `${reader.dataset.title || "Publication"} (PDF)`;
                    frame.src = `${path}#view=FitH`;
                    frame.addEventListener("load", function () {
                        setState("ready");
                    });
                    // Some browsers never fire "load" for a PDF frame.
                    window.setTimeout(function () {
                        if (reader.dataset.state === "loading") {
                            setState("ready");
                        }
                    }, 4000);
                    stage.appendChild(frame);
                })
                .catch(function () {
                    window.clearTimeout(timer);
                    setState("error");
                });
        };

        if (retry) {
            retry.addEventListener("click", load);
        }

        load();
    }

    // ------------------------------------------------------
    // 5. Paystack checkout
    // ------------------------------------------------------
    // "Buy" buttons with data-checkout="paystack" (rendered only when
    // js/api-config.js names the shop API) ask for the buyer's email, start a
    // Paystack checkout on the Worker (which sets the price from the
    // published catalogue) and go to Paystack's secure page. After paying,
    // Paystack sends the buyer to /library/checkout/ to download the PDF.

    function shopAPI() {
        const config = window.MANTECH_API_CONFIG || {};
        try {
            const url = new URL(String(config.apiBaseUrl || ""));
            const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
            if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
                return "";
            }
            return url.origin;
        } catch (error) {
            return "";
        }
    }

    function postJSON(path, body) {
        return fetch(shopAPI() + path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        }).then(function (response) {
            return response.json().catch(function () {
                return {};
            }).then(function (payload) {
                return { ok: response.ok, status: response.status, payload: payload };
            });
        });
    }

    const buyLinks = document.querySelectorAll('a[data-checkout="paystack"]');
    if (buyLinks.length && shopAPI() && typeof HTMLDialogElement === "function") {
        const dialog = document.createElement("dialog");
        dialog.className = "checkout-dialog";
        dialog.setAttribute("aria-labelledby", "checkoutDialogTitle");
        dialog.innerHTML = [
            '<form class="checkout-form" novalidate>',
            '  <button type="button" class="checkout-close" data-checkout-close aria-label="Close">×</button>',
            '  <p class="library-kicker">Secure checkout</p>',
            '  <h2 id="checkoutDialogTitle"></h2>',
            '  <p class="checkout-price"></p>',
            '  <label for="checkoutEmail">Your email address (for your receipt)</label>',
            '  <input type="email" id="checkoutEmail" name="email" autocomplete="email" required maxlength="254" placeholder="you@example.com">',
            '  <p class="checkout-error" role="alert" hidden></p>',
            '  <button type="submit" class="library-button is-block">Continue to secure payment</button>',
            '  <p class="checkout-small">You pay on Paystack\'s secure page. Your PDF is ready to download as soon as your payment goes through.</p>',
            '</form>'
        ].join("");
        document.body.appendChild(dialog);

        const form = dialog.querySelector("form");
        const title = dialog.querySelector("h2");
        const price = dialog.querySelector(".checkout-price");
        const input = dialog.querySelector("input");
        const error = dialog.querySelector(".checkout-error");
        const submit = dialog.querySelector('button[type="submit"]');
        let current = null;

        function showError(message) {
            error.textContent = message;
            error.hidden = !message;
        }

        buyLinks.forEach(function (link) {
            link.addEventListener("click", function (event) {
                event.preventDefault();
                current = link;
                title.textContent = link.dataset.title || "";
                price.textContent = link.dataset.price || "";
                showError("");
                submit.disabled = false;
                submit.textContent = "Continue to secure payment";
                dialog.showModal();
                input.focus();
            });
        });

        dialog.querySelector("[data-checkout-close]").addEventListener("click", function () {
            dialog.close();
        });
        dialog.addEventListener("click", function (event) {
            if (event.target === dialog) {
                dialog.close();
            }
        });

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            const email = input.value.trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                showError("Enter a valid email address.");
                input.focus();
                return;
            }
            showError("");
            submit.disabled = true;
            submit.textContent = "Opening secure payment…";
            postJSON("/api/shop/checkout", { slug: current.dataset.slug, email: email }).then(function (result) {
                const url = result.payload && result.payload.authorizationUrl;
                if (result.ok && typeof url === "string" && /^https:\/\/([a-z0-9-]+\.)*paystack\.(com|co)\//.test(url)) {
                    window.location.assign(url);
                    return;
                }
                const message = result.payload && result.payload.error && result.payload.error.message;
                throw new Error(message || "We could not start the payment.");
            }).catch(function (problem) {
                submit.disabled = false;
                submit.textContent = "Continue to secure payment";
                showError(problem && problem.message && problem.message !== "Failed to fetch" ? problem.message : "We could not reach the payment service. Please check your connection and try again.");
            });
        });
    }

    // ------------------------------------------------------
    // 6. Order page (/library/checkout/): confirm the payment
    // ------------------------------------------------------

    const checkoutPage = document.querySelector("[data-checkout-page]");
    if (checkoutPage) {
        const params = new URLSearchParams(window.location.search);
        const reference = params.get("reference") || params.get("trxref") || "";
        let attempts = 0;
        let timer = null;

        function show(state) {
            checkoutPage.querySelectorAll("[data-checkout-state]").forEach(function (panel) {
                panel.hidden = panel.getAttribute("data-checkout-state") !== state;
            });
        }

        function confirmPayment() {
            window.clearTimeout(timer);
            if (!/^MM-[A-F0-9]{24}$/.test(reference) || !shopAPI()) {
                const message = checkoutPage.querySelector("[data-checkout-error]");
                message.textContent = "This page needs the order link from your payment. Open it from the page Paystack sent you back to after paying.";
                show("error");
                return;
            }
            show("checking");
            attempts += 1;
            postJSON("/api/shop/confirm", { reference: reference }).then(function (result) {
                const data = result.payload || {};
                checkoutPage.querySelectorAll("[data-checkout-reference]").forEach(function (node) {
                    node.textContent = reference;
                });
                if (result.ok && data.status === "paid") {
                    checkoutPage.querySelector("[data-checkout-summary]").textContent = data.title + " · " + data.amount;
                    checkoutPage.querySelector("[data-checkout-download]").href = data.downloadUrl;
                    checkoutPage.querySelector("[data-checkout-note]").textContent =
                        (data.emailedTo ? "We've also emailed the link to " + data.emailedTo + ". " : "") +
                        "The link works until " + data.expiresOn + ", for up to " + data.downloadLimit + " downloads. Save the PDF to your device.";
                    show("paid");
                    return;
                }
                if (result.ok && (data.status === "failed" || data.status === "review")) {
                    show(data.status);
                    return;
                }
                if (result.ok && data.status === "pending") {
                    show("pending");
                    if (attempts < 6) {
                        timer = window.setTimeout(confirmPayment, 4000);
                    }
                    return;
                }
                throw new Error((data.error && data.error.message) || "");
            }).catch(function (problem) {
                if (problem && problem.message) {
                    checkoutPage.querySelector("[data-checkout-error]").textContent = problem.message;
                }
                show("error");
            });
        }

        checkoutPage.querySelectorAll("[data-checkout-retry]").forEach(function (button) {
            button.addEventListener("click", function () {
                attempts = 0;
                confirmPayment();
            });
        });

        confirmPayment();
    }

})();
