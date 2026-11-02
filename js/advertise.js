const advertisingForm =
    document.getElementById("advertisingForm");

const advertisingFormStatus =
    document.getElementById("advertisingFormStatus");

const advertisingSubmit =
    document.getElementById("advertisingSubmit");

const turnstileContainer =
    document.getElementById("turnstileWidget");

const advertisingConfig =
    window.MANTECH_API_CONFIG || {};

let turnstileWidgetId = "";
let turnstileToken = "";

function setAdvertisingStatus(message) {
    advertisingFormStatus.textContent = message;
}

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

function loadTurnstile() {
    return new Promise(function (resolve, reject) {
        if (window.turnstile) {
            resolve();
            return;
        }

        const script = document.createElement("script");
        script.src =
            "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", resolve, { once: true });
        script.addEventListener("error", function () {
            reject(new Error("Spam protection could not be loaded."));
        }, { once: true });
        document.head.appendChild(script);
    });
}

async function initializeAdvertisingForm() {
    if (
        !advertisingConfig.apiBaseUrl ||
        !advertisingConfig.turnstileSiteKey ||
        !isValidAPIBaseURL(advertisingConfig.apiBaseUrl)
    ) {
        setAdvertisingStatus(
            "Secure online delivery is not configured yet. Please email mabasaamu0@gmail.com directly."
        );
        return;
    }

    try {
        await loadTurnstile();
        turnstileWidgetId = window.turnstile.render(turnstileContainer, {
            sitekey: advertisingConfig.turnstileSiteKey,
            action: "advertising_enquiry",
            callback: function (token) {
                turnstileToken = token;
                advertisingSubmit.disabled = false;
                setAdvertisingStatus("Verification complete. You can now send your enquiry.");
            },
            "expired-callback": function () {
                turnstileToken = "";
                advertisingSubmit.disabled = true;
                setAdvertisingStatus("Verification expired. Complete the challenge again.");
            },
            "error-callback": function () {
                turnstileToken = "";
                advertisingSubmit.disabled = true;
                setAdvertisingStatus("Spam protection is unavailable. Please email us directly.");
            }
        });
    } catch (error) {
        setAdvertisingStatus(
            error instanceof Error
                ? `${error.message} Please email us directly.`
                : "Spam protection is unavailable. Please email us directly."
        );
    }
}

advertisingForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (String(new FormData(advertisingForm).get("website") || "").trim() !== "") {
        setAdvertisingStatus("The enquiry could not be verified.");
        return;
    }

    if (!turnstileToken) {
        setAdvertisingStatus("Complete the spam-protection challenge before sending.");
        return;
    }

    advertisingSubmit.disabled = true;
    setAdvertisingStatus("Sending your enquiry…");

    try {
        const formData = new FormData(advertisingForm);
        const response = await fetch(
            `${advertisingConfig.apiBaseUrl.replace(/\/+$/, "")}/api/advertise`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    companyName: String(formData.get("companyName") || "").trim(),
                    contactPerson: String(formData.get("contactPerson") || "").trim(),
                    businessEmail: String(formData.get("businessEmail") || "").trim(),
                    advertisingInterest: String(formData.get("advertisingInterest") || ""),
                    campaignDescription: String(formData.get("campaignDescription") || "").trim(),
                    advertisingBudget: String(formData.get("advertisingBudget") || "").trim(),
                    website: "",
                    turnstileToken
                })
            }
        );

        let payload;

        try {
            payload = await response.json();
        } catch (error) {
            throw new Error("The enquiry service returned an unreadable response.");
        }

        if (!response.ok) {
            throw new Error(
                payload && payload.error && payload.error.message
                    ? payload.error.message
                    : "Your enquiry could not be sent."
            );
        }

        advertisingForm.reset();
        setAdvertisingStatus("Your enquiry has been sent. Thank you for getting in touch.");
    } catch (error) {
        setAdvertisingStatus(
            error instanceof Error
                ? error.message
                : "Your enquiry could not be sent. Please email us directly."
        );
    } finally {
        turnstileToken = "";

        if (window.turnstile && turnstileWidgetId) {
            window.turnstile.reset(turnstileWidgetId);
        } else {
            advertisingSubmit.disabled = true;
        }
    }
});

initializeAdvertisingForm();
