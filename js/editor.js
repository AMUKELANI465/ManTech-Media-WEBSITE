const editorConfig =
    window.MANTECH_API_CONFIG || {};

const editorStatus =
    document.getElementById("editorStatus");

const editorSignIn =
    document.getElementById("editorSignIn");

const editorApplication =
    document.getElementById("editorApplication");

const draftForm =
    document.getElementById("draftForm");

const draftSources =
    document.getElementById("draftSources");

const draftSourceTemplate =
    document.getElementById("draftSourceTemplate");

const generateDraftButton =
    document.getElementById("generateDraft");

const draftResult =
    document.getElementById("draftResult");

const draftOutput =
    document.getElementById("draftOutput");

const editorialReview =
    document.getElementById("editorialReview");

const clerkSignIn =
    document.getElementById("clerkSignIn");

const clerkUserButton =
    document.getElementById("clerkUserButton");

function isValidAPIBaseURL(value) {
    try {
        const url = new URL(String(value || ""));
        const isLocal =
            url.hostname === "localhost" ||
            url.hostname === "127.0.0.1";

        return (url.protocol === "https:" || (isLocal && url.protocol === "http:")) &&
            url.pathname === "/" &&
            url.search === "" &&
            url.hash === "";
    } catch (error) {
        return false;
    }
}

function loadScript(url, attributes) {
    return new Promise(function (resolve, reject) {
        const script = document.createElement("script");
        script.src = url;
        script.async = true;
        script.crossOrigin = "anonymous";

        for (const [name, value] of Object.entries(attributes || {})) {
            script.setAttribute(name, value);
        }

        script.addEventListener("load", resolve, { once: true });
        script.addEventListener("error", function () {
            reject(new Error("The authentication interface could not be loaded."));
        }, { once: true });
        document.head.appendChild(script);
    });
}

function clerkFrontendAPI(publishableKey) {
    const encodedDomain =
        String(publishableKey).split("_")[2];

    if (!encodedDomain) {
        throw new Error("The Clerk publishable key is invalid.");
    }

    const domain =
        atob(encodedDomain).replace(/\$$/, "");

    if (!/^[a-z0-9.-]+$/i.test(domain)) {
        throw new Error("The Clerk frontend domain is invalid.");
    }

    return domain;
}

function updateSourceControls() {
    const entries = [
        ...draftSources.querySelectorAll(".editor-source-entry")
    ];

    entries.forEach(function (entry, index) {
        const legend = entry.querySelector("legend");
        const removeButton = entry.querySelector(".remove-draft-source");

        legend.textContent = `Source ${index + 1}`;
        removeButton.disabled = entries.length === 1;
    });

    document.getElementById("addDraftSource").disabled =
        entries.length >= 5;
}

function collectSources() {
    return [
        ...draftSources.querySelectorAll(".editor-source-entry")
    ].map(function (entry) {
        return {
            title: entry.querySelector(".source-title").value.trim(),
            url: entry.querySelector(".source-url").value.trim(),
            notes: entry.querySelector(".source-notes").value.trim()
        };
    });
}

function renderReviewChecks(checks) {
    editorialReview.replaceChildren();

    checks.forEach(function (check) {
        const item = document.createElement("li");
        item.textContent = check;
        editorialReview.appendChild(item);
    });
}

async function submitDraft(event) {
    event.preventDefault();
    generateDraftButton.disabled = true;
    editorStatus.textContent = "Generating a draft from the supplied source notes…";

    try {
        const session = window.Clerk && window.Clerk.session;

        if (!session) {
            throw new Error("Sign in again before generating a draft.");
        }

        const token = await session.getToken();

        if (!token) {
            throw new Error("Sign in again before generating a draft.");
        }

        const response = await fetch(
            `${editorConfig.apiBaseUrl.replace(/\/+$/, "")}/api/drafts`,
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    topic: document.getElementById("draftTopic").value.trim(),
                    category: document.getElementById("draftCategory").value,
                    sources: collectSources()
                })
            }
        );

        let payload;

        try {
            payload = await response.json();
        } catch (error) {
            throw new Error("The draft service returned an unreadable response.");
        }

        if (!response.ok) {
            throw new Error(
                payload && payload.error && payload.error.message
                    ? payload.error.message
                    : "The draft could not be generated."
            );
        }

        if (!payload.draft || !Array.isArray(payload.editorialReview)) {
            throw new Error("The draft service returned an incomplete result.");
        }

        draftOutput.value =
            JSON.stringify(payload.draft, null, 4);

        renderReviewChecks(payload.editorialReview);
        draftResult.hidden = false;
        editorStatus.textContent = payload.saved
            ? `Draft saved to the editorial desk as "${payload.saved.id}" (status: Draft). Verify every claim, edit it, and submit it for approval.`
            : "Draft generated. Review the sources, verify every claim, and edit before publication.";

        if (payload.saved) {
            document.dispatchEvent(new CustomEvent("mantech:draft-saved", { detail: payload.saved }));
        }
        draftResult.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
        editorStatus.textContent =
            error instanceof Error
                ? error.message
                : "The draft could not be generated. Try again later.";
    } finally {
        generateDraftButton.disabled = false;
    }
}

async function initializeEditor() {
    if (
        !editorConfig.apiBaseUrl ||
        !editorConfig.clerkPublishableKey ||
        !isValidAPIBaseURL(editorConfig.apiBaseUrl)
    ) {
        editorStatus.textContent =
            "Editorial access is not configured. Set the API URL and Clerk publishable key in js/api-config.js.";
        return;
    }

    try {
        const domain =
            clerkFrontendAPI(editorConfig.clerkPublishableKey);

        await loadScript(
            `https://${domain}/npm/@clerk/ui@1/dist/ui.browser.js`
        );
        await loadScript(
            `https://${domain}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`,
            { "data-clerk-publishable-key": editorConfig.clerkPublishableKey }
        );

        if (!window.Clerk) {
            throw new Error("The Clerk authentication interface did not initialize.");
        }

        await window.Clerk.load({
            ui: { ClerkUI: window.__internal_ClerkUICtor }
        });

        if (window.Clerk.isSignedIn) {
            editorSignIn.hidden = true;
            editorApplication.hidden = false;
            window.Clerk.mountUserButton(clerkUserButton);
            editorStatus.textContent =
                "Signed in. Only authorised editor accounts can generate drafts.";
            document.dispatchEvent(new CustomEvent("mantech:editor-ready"));
        } else {
            editorSignIn.hidden = false;
            window.Clerk.mountSignIn(clerkSignIn);
            editorStatus.textContent =
                "Sign in with an authorised editorial account.";
        }
    } catch (error) {
        editorStatus.textContent =
            error instanceof Error
                ? error.message
                : "The editorial sign-in service could not be loaded.";
    }
}

document.getElementById("addDraftSource").addEventListener("click", function () {
    const entries =
        draftSources.querySelectorAll(".editor-source-entry");

    if (entries.length >= 5) {
        return;
    }

    const entry =
        draftSourceTemplate.content.firstElementChild.cloneNode(true);

    draftSources.appendChild(entry);
    updateSourceControls();
});

draftSources.addEventListener("click", function (event) {
    const removeButton =
        event.target.closest(".remove-draft-source");

    if (removeButton && draftSources.querySelectorAll(".editor-source-entry").length > 1) {
        removeButton.closest(".editor-source-entry").remove();
        updateSourceControls();
    }
});

draftForm.addEventListener("submit", submitDraft);

document.getElementById("copyDraft").addEventListener("click", async function () {
    try {
        await navigator.clipboard.writeText(draftOutput.value);
        editorStatus.textContent = "Draft JSON copied. It is still unpublished and needs editorial review.";
    } catch (error) {
        editorStatus.textContent = "Copy failed. Select the draft JSON and copy it manually.";
    }
});

if (typeof categoryTaxonomy !== "undefined") {
    const draftCategory = document.getElementById("draftCategory");
    draftCategory.replaceChildren(...categoryTaxonomy.map(function (category) {
        const option = document.createElement("option");
        option.value = category.slug;
        option.textContent = category.parent ? `Football — ${category.name}` : category.title;
        return option;
    }));
}

updateSourceControls();
initializeEditor();
