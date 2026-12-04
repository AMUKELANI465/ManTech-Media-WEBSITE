// ==========================================================
// REACTIONS.JS — ManTech Reactions on article pages
// ==========================================================
// Readers can choose one reaction per story, change it, or remove it by
// pressing the selected reaction again. No account is needed.
//
// Counts come from the Mantech API (cloudflare-api, D1 database). The
// browser keeps a random, anonymous voter token in localStorage so the
// API can recognise a returning reader and replace (not add) their
// reaction. The API stores only a keyed hash of that token, and rate-limits
// requests per IP address.
//
// If the API is not configured (js/api-config.js apiBaseUrl is empty) or
// cannot be reached, the section stays hidden: the page never shows
// buttons that do nothing or counts that are not real.
// ==========================================================

(function () {

    const section =
        document.getElementById("reactions");

    if (!section) {
        return;
    }

    const REACTIONS = [
        { key: "interesting", label: "Interesting" },
        { key: "insightful", label: "Insightful" },
        { key: "surprising", label: "Surprising" },
        { key: "inspiring", label: "Inspiring" },
        { key: "concerning", label: "Concerning" }
    ];

    const VOTER_KEY = "mantechReactionVoter";
    const config = window.MANTECH_API_CONFIG || {};
    const articleId = section.dataset.articleId || "";
    const buttonsContainer = section.querySelector(".reactions-buttons");
    const status = section.querySelector(".reactions-status");

    function apiBase() {
        try {
            const url = new URL(String(config.apiBaseUrl || ""));
            const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";

            if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
                return "";
            }

            return url.origin;
        } catch {
            return "";
        }
    }

    const base = apiBase();

    if (!base || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(articleId) || !buttonsContainer) {
        return;
    }

    function voterId() {
        try {
            let id = localStorage.getItem(VOTER_KEY);

            if (!id || !/^[A-Za-z0-9-]{20,64}$/.test(id)) {
                id = crypto.randomUUID();
                localStorage.setItem(VOTER_KEY, id);
            }

            return id;
        } catch {
            // Storage blocked: the reaction still counts, but this browser
            // cannot change it on a later visit.
            if (!window.__mantechVoter) {
                window.__mantechVoter = crypto.randomUUID();
            }
            return window.__mantechVoter;
        }
    }

    let state = { counts: {}, current: null };
    let busy = false;

    function setStatus(message) {
        if (status) {
            status.textContent = message;
        }
    }

    function render() {
        buttonsContainer.innerHTML = "";

        for (const reaction of REACTIONS) {
            const button = document.createElement("button");
            const count = Number(state.counts[reaction.key]) || 0;
            const selected = state.current === reaction.key;

            button.type = "button";
            button.className = "reaction-button";
            button.dataset.reaction = reaction.key;
            button.setAttribute("aria-pressed", selected ? "true" : "false");
            button.disabled = busy;

            const label = document.createElement("span");
            label.className = "reaction-label";
            label.textContent = reaction.label;

            const total = document.createElement("span");
            total.className = "reaction-count";
            total.textContent = String(count);
            total.setAttribute("aria-label", `${count} ${count === 1 ? "reader" : "readers"}`);

            button.append(label, total);
            button.addEventListener("click", function () {
                choose(selected ? null : reaction.key);
            });

            buttonsContainer.appendChild(button);
        }
    }

    function applyResponse(payload) {
        if (!payload || typeof payload !== "object" || !payload.counts) {
            throw new Error("Unexpected reactions response.");
        }

        state = {
            counts: payload.counts,
            current: payload.current || null
        };
    }

    async function request(method, body) {
        const url = new URL("/api/reactions", base);
        url.searchParams.set("article", articleId);

        const response = await fetch(url, {
            method,
            headers: {
                "Content-Type": "application/json",
                "X-Reaction-Voter": voterId()
            },
            body: body ? JSON.stringify(body) : undefined,
            credentials: "omit",
            cache: "no-store"
        });

        const payload = await response.json().catch(function () {
            return null;
        });

        if (!response.ok) {
            const message = payload && payload.error && payload.error.message;
            const error = new Error(message || "Reactions are unavailable right now.");
            error.status = response.status;
            throw error;
        }

        return payload;
    }

    async function choose(reaction) {
        if (busy) {
            return;
        }

        const previous = state;
        busy = true;

        // Optimistic update so the interface responds immediately.
        const counts = { ...state.counts };
        if (state.current) {
            counts[state.current] = Math.max(0, (Number(counts[state.current]) || 0) - 1);
        }
        if (reaction) {
            counts[reaction] = (Number(counts[reaction]) || 0) + 1;
        }
        state = { counts, current: reaction };
        render();
        setStatus("Saving…");

        try {
            applyResponse(await request("PUT", { articleId, reaction }));
            setStatus(reaction ? "Thanks — your reaction is saved." : "Your reaction was removed.");
        } catch (error) {
            state = previous;
            setStatus(error.status === 429
                ? "You're reacting quickly. Please wait a moment and try again."
                : "Your reaction couldn't be saved. Please try again later.");
        } finally {
            busy = false;
            render();
        }
    }

    request("GET")
        .then(function (payload) {
            applyResponse(payload);
            render();
            section.hidden = false;
        })
        .catch(function () {
            // Keep the section hidden rather than showing invented counts.
        });

})();
