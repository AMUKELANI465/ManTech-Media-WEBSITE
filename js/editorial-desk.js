// ==========================================================
// EDITORIAL-DESK.JS — the editorial workflow screen in pages/editor.html
// ==========================================================
// Lists stories by status, edits them, and sends workflow actions
// (submit, request changes, approve, reject, publish) to the Mantech API.
//
// The buttons shown depend on the signed-in user's role, but that is only
// a convenience: every rule (who may approve or publish, which revision was
// approved, what a story needs before review) is enforced by the API in
// cloudflare-api/src/editorial.js. All editor-supplied text is inserted
// with textContent, never as HTML.
// ==========================================================

(function () {

    const config = window.MANTECH_API_CONFIG || {};
    const $ = function (id) {
        return document.getElementById(id);
    };

    const desk = $("editorialDesk");
    const story = $("deskStory");

    if (!desk || !story) {
        return;
    }

    const STATUS_LABELS = {
        researching: "Researching",
        draft: "Draft",
        awaiting_approval: "Awaiting editorial approval",
        changes_requested: "Changes requested",
        approved: "Approved",
        published: "Published",
        rejected: "Rejected"
    };

    const ACTIONS = [
        { action: "start_drafting", label: "Mark as drafting", role: "editor", from: ["researching"] },
        { action: "submit", label: "Submit for approval", role: "editor", from: ["researching", "draft", "changes_requested"] },
        { action: "request_changes", label: "Request changes", role: "approver", from: ["awaiting_approval", "approved"], note: true },
        { action: "approve", label: "Approve this revision", role: "approver", from: ["awaiting_approval"] },
        { action: "publish", label: "Publish", role: "approver", from: ["approved"], confirm: "Publish this approved revision? It will be marked Published and can then be added to the website." },
        { action: "reject", label: "Reject", role: "approver", from: ["researching", "draft", "awaiting_approval", "changes_requested", "approved"], note: true, confirm: "Reject this story?" },
        { action: "reopen", label: "Reopen as draft", role: "approver", from: ["rejected"] }
    ];

    let roles = [];
    let current = null;

    function status(message) {
        const element = $("editorStatus");
        if (element) {
            element.textContent = message;
        }
    }

    async function api(path, options) {
        const session = window.Clerk && window.Clerk.session;
        const token = session ? await session.getToken() : null;

        if (!token) {
            throw new Error("Sign in again to continue.");
        }

        const response = await fetch(`${String(config.apiBaseUrl).replace(/\/+$/, "")}${path}`, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
        const payload = await response.json().catch(function () {
            return null;
        });

        if (!response.ok) {
            const error = new Error(payload && payload.error ? payload.error.message : `Request failed (${response.status}).`);
            error.problems = payload && payload.error ? payload.error.problems : null;
            error.status = response.status;
            throw error;
        }

        return payload;
    }

    // ------------------------------------------------------
    // Body markup ⇄ content blocks
    // ------------------------------------------------------

    function parseBody(text) {
        const blocks = [];
        const chunks = String(text).replace(/\r\n/g, "\n").split(/\n\s*\n/);

        for (const raw of chunks) {
            const chunk = raw.trim();
            if (!chunk) {
                continue;
            }

            if (chunk.startsWith("### ")) {
                blocks.push({ type: "subheading", text: chunk.slice(4).trim() });
            } else if (chunk.startsWith("## ")) {
                blocks.push({ type: "heading", text: chunk.slice(3).trim() });
            } else if (chunk.startsWith("! ")) {
                blocks.push({ type: "note", text: chunk.slice(2).trim() });
            } else if (chunk.startsWith("> ")) {
                const body = chunk.slice(2).trim();
                const [quotePart, url] = body.split(/\s+\|\s+(?=https:\/\/)/);
                const dash = quotePart.lastIndexOf(" — ");
                blocks.push({
                    type: "quote",
                    text: (dash > 0 ? quotePart.slice(0, dash) : quotePart).trim(),
                    attribution: (dash > 0 ? quotePart.slice(dash + 3) : "").trim(),
                    ...(url ? { url: url.trim() } : {})
                });
            } else if (/^- /.test(chunk)) {
                blocks.push({
                    type: "list",
                    items: chunk.split("\n").map(function (line) {
                        return line.replace(/^- /, "").trim();
                    }).filter(Boolean)
                });
            } else if (/^\[youtube /i.test(chunk) && chunk.endsWith("]")) {
                // [youtube ID | Title | Publisher | Relevance | https://channel]
                // Extra parts are recognised by shape, so older
                // [youtube ID | Title | Publisher | https://channel] still parses.
                const [id, title, publisher, ...extra] = chunk.slice(9, -1).split("|").map(function (part) {
                    return part.trim();
                });
                const channelUrl = extra.find(function (part) {
                    return /^https:\/\//i.test(part);
                });
                const attribution = extra.find(function (part) {
                    return /^attribution:/i.test(part);
                });
                const relevance = extra.filter(function (part) {
                    return part && part !== channelUrl && part !== attribution;
                }).join(" | ");
                blocks.push({
                    type: "video",
                    provider: "youtube",
                    id,
                    title: title || "",
                    publisher: publisher || "",
                    url: `https://www.youtube.com/watch?v=${encodeURIComponent(id || "")}`,
                    ...(relevance ? { relevance } : {}),
                    ...(attribution ? { attribution: attribution.replace(/^attribution:\s*/i, "") } : {}),
                    ...(channelUrl ? { channelUrl } : {})
                });
            } else {
                blocks.push({ type: "paragraph", text: chunk.replace(/\s*\n\s*/g, " ") });
            }
        }

        return blocks;
    }

    function serializeBody(blocks) {
        return blocks
            .filter(function (block) {
                return block.type !== "source";
            })
            .map(function (block) {
                switch (block.type) {
                    case "heading": return `## ${block.text}`;
                    case "subheading": return `### ${block.text}`;
                    case "note": return `! ${block.text}`;
                    case "quote": return `> ${block.text} — ${block.attribution}${block.url ? ` | ${block.url}` : ""}`;
                    case "list": return block.items.map(function (item) {
                        return `- ${item}`;
                    }).join("\n");
                    case "video": return `[youtube ${[
                        block.id,
                        block.title,
                        block.publisher,
                        ...[
                            block.relevance,
                            block.attribution ? `Attribution: ${block.attribution}` : "",
                            block.channelUrl
                        ].filter(Boolean)
                    ].join(" | ")}]`;
                    default: return block.text;
                }
            })
            .join("\n\n");
    }

    function parseSources(text) {
        return String(text).split(/\r?\n/).map(function (line) {
            return line.trim();
        }).filter(Boolean).map(function (line) {
            const split = line.lastIndexOf("|");
            return {
                type: "source",
                text: (split > 0 ? line.slice(0, split) : line).trim(),
                url: (split > 0 ? line.slice(split + 1) : "").trim()
            };
        });
    }

    function serializeSources(blocks) {
        return blocks.filter(function (block) {
            return block.type === "source";
        }).map(function (block) {
            return `${block.text} | ${block.url}`;
        }).join("\n");
    }

    // ------------------------------------------------------
    // Rendering
    // ------------------------------------------------------

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text !== undefined) {
            node.textContent = text;
        }
        if (className) {
            node.className = className;
        }
        return node;
    }

    function fillCategoryControls() {
        if (typeof categoryTaxonomy === "undefined") {
            return;
        }

        $("deskCategory").replaceChildren(...categoryTaxonomy.map(function (category) {
            const option = element("option", category.parent ? `Football — ${category.name}` : category.title);
            option.value = category.slug;
            return option;
        }));

        $("deskTopics").replaceChildren(...categoryTaxonomy.map(function (category) {
            const label = element("label", "", "desk-checkbox");
            const box = document.createElement("input");
            box.type = "checkbox";
            box.value = category.slug;
            label.append(box, document.createTextNode(` ${category.name}`));
            return label;
        }));
    }

    async function loadList() {
        const filter = $("deskFilter").value;
        const list = $("deskList");
        list.replaceChildren(element("li", "Loading…"));

        try {
            const payload = await api(`/api/editorial/articles${filter ? `?status=${encodeURIComponent(filter)}` : ""}`);
            list.replaceChildren();

            if (payload.articles.length === 0) {
                list.appendChild(element("li", "No stories here."));
                return;
            }

            for (const item of payload.articles) {
                const row = element("li");
                const button = element("button", item.title || item.id, "desk-list-item");
                button.type = "button";
                button.addEventListener("click", function () {
                    openStory(item.id);
                });
                const meta = element("span", ` ${STATUS_LABELS[item.status] || item.status} · revision ${item.revision}${item.aiAssisted ? " · AI-assisted" : ""} · ${item.updatedAt.slice(0, 16).replace("T", " ")}`, "desk-list-meta");
                row.append(button, meta);
                if (item.video && item.video !== "verified") {
                    row.append(" ", videoBadge(item.video));
                }
                list.appendChild(row);
            }
        } catch (error) {
            list.replaceChildren(element("li", error.message));
        }
    }

    function renderPreview(article) {
        const preview = $("deskPreview");
        preview.replaceChildren(element("h2", article.title || "(no headline)"), element("p", article.description || "", "article-dek"));

        for (const block of article.content) {
            if (block.type === "heading") {
                preview.appendChild(element("h3", block.text));
            } else if (block.type === "subheading") {
                preview.appendChild(element("h4", block.text));
            } else if (block.type === "quote") {
                preview.appendChild(element("blockquote", `“${block.text}” — ${block.attribution}`));
            } else if (block.type === "list") {
                const list = element("ul");
                block.items.forEach(function (item) {
                    list.appendChild(element("li", item));
                });
                preview.appendChild(list);
            } else if (block.type === "video") {
                preview.appendChild(element("p", `[Video: ${block.publisher} — ${block.title} (YouTube ${block.id}). Review it in the Video panel.]`, "desk-preview-embed"));
            } else if (block.type === "source") {
                preview.appendChild(element("p", `Source: ${block.text} — ${block.url}`, "desk-preview-source"));
            } else {
                preview.appendChild(element("p", block.text));
            }
        }
    }

    // ------------------------------------------------------
    // Video requirement: every story needs a verified publisher video
    // (or an approver's logged exception). Verification is done by the
    // Worker with YouTube's oEmbed endpoint; nothing here can mark a video
    // as verified.
    // ------------------------------------------------------

    const VIDEO_LABELS = {
        verified: "Verified",
        unverified: "Not verified",
        unchecked: "Not checked for this revision",
        video_required: "Video Required",
        exception: "Exception granted"
    };
    const VIDEO_STATUS_TEXT = {
        verified: "Verified: exists, embedding enabled, channel and title match",
        invalid: "Incomplete or invalid entry",
        not_found: "Not found on YouTube (removed, private or wrong ID)",
        not_embeddable: "Embedding disabled by the publisher: cannot be used",
        publisher_mismatch: "Channel does not match the publisher named",
        title_mismatch: "Title does not match the YouTube title",
        check_failed: "Check could not reach YouTube: try again"
    };
    const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

    function videoBadge(label) {
        const badge = element("span", VIDEO_LABELS[label] || label, "desk-video-badge");
        badge.dataset.video = label;
        return badge;
    }

    function definitionRow(list, term, value, href) {
        list.appendChild(element("dt", term));
        const description = element("dd");
        if (href) {
            const link = element("a", value);
            link.href = href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            description.appendChild(link);
        } else {
            description.textContent = value;
        }
        list.appendChild(description);
    }

    // Click-to-load preview: nothing is requested from YouTube until the
    // editor presses the button. Only a validated 11-character ID is used.
    function videoPreview(id, title) {
        const frame = element("div", undefined, "article-video-frame desk-video-frame");
        const button = element("button", `Load preview: ${title}`, "editor-secondary-button desk-video-load");
        button.type = "button";
        button.addEventListener("click", function () {
            if (!YOUTUBE_ID.test(id)) {
                return;
            }
            const iframe = document.createElement("iframe");
            iframe.src = `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
            iframe.title = `Preview: ${title}`;
            iframe.loading = "lazy";
            iframe.referrerPolicy = "strict-origin-when-cross-origin";
            iframe.allow = "encrypted-media; picture-in-picture; fullscreen";
            frame.replaceChildren(iframe);
        });
        frame.appendChild(button);
        return frame;
    }

    function renderVideos(article, label) {
        const container = $("deskVideos");
        container.replaceChildren();
        $("deskVideoBadge").replaceChildren(videoBadge(label));

        const videos = article.content.filter(function (block) {
            return block.type === "video";
        });
        const check = article.videoCheck && article.videoCheck.revision === article.revision ? article.videoCheck : null;

        if (videos.length === 0) {
            container.appendChild(element("p", article.videoException
                ? `No video. Exception granted by ${article.videoException.grantedBy} on ${String(article.videoException.grantedAt).slice(0, 10)}: ${article.videoException.note}`
                : "Video Required: this story stays in draft until a relevant video from the original publisher's YouTube channel is added and verified, or an approver grants an exception.", "desk-video-required"));
        }

        videos.forEach(function (block, index) {
            const result = check ? check.videos[index] : null;
            const card = element("div", undefined, "desk-video-card");
            const list = element("dl", undefined, "desk-video-facts");
            const watchURL = `https://www.youtube.com/watch?v=${encodeURIComponent(block.id)}`;

            definitionRow(list, "Title", block.title || "(missing)");
            definitionRow(list, "Publisher", block.publisher || "(missing)");
            definitionRow(list, "URL", block.url || watchURL, block.url || watchURL);
            definitionRow(list, "Relevance", block.relevance || "(missing: explain why this video belongs in the story)");
            definitionRow(list, "Attribution", block.attribution || `Default: Video: "${block.title}" by ${block.publisher}, via YouTube. Not Mantech Media footage.`);
            definitionRow(list, "Verification", result
                ? VIDEO_STATUS_TEXT[result.status] || result.status
                : "Not checked for this revision");
            if (result && result.channel) {
                definitionRow(list, "YouTube channel", result.channel, result.channelUrl || undefined);
            }
            if (result && result.youtubeTitle) {
                definitionRow(list, "YouTube title", result.youtubeTitle);
            }
            definitionRow(list, "Embedding", !result
                ? "Unknown until checked"
                : result.status === "not_embeddable"
                    ? "Disabled by the publisher"
                    : ["verified", "publisher_mismatch", "title_mismatch"].includes(result.status)
                        ? "Enabled (per YouTube oEmbed)"
                        : "Unknown");
            if (check) {
                definitionRow(list, "Checked", check.checkedAt.slice(0, 16).replace("T", " "));
            }

            card.appendChild(list);
            if (result && result.problems.length) {
                const problems = element("ul", undefined, "desk-video-problems");
                result.problems.forEach(function (problem) {
                    problems.appendChild(element("li", problem));
                });
                card.appendChild(problems);
            }
            card.appendChild(element("p", "Before approving: watch it, confirm it comes from the publisher's official channel (not a re-upload), that it supports the story, and that it is not described as Mantech Media footage.", "editor-privacy-note"));
            card.appendChild(videoPreview(block.id, block.title || block.id));
            container.appendChild(card);
        });

        const editable = !["published", "rejected"].includes(article.status);
        $("deskVideoCheck").disabled = !editable || videos.length === 0;
        $("deskVideoException").hidden = !roles.includes("approver") || !editable || videos.length > 0;
        $("deskVideoExceptionGrant").hidden = Boolean(article.videoException);
        $("deskVideoExceptionRevoke").hidden = !article.videoException;
    }

    async function checkVideos() {
        if (!current) {
            return;
        }
        status("Checking videos with YouTube…");
        try {
            const result = await api(`/api/editorial/articles/${encodeURIComponent(current.id)}/video-check`, { method: "POST", body: "{}" });
            const check = result.article && result.article.videoCheck;
            status(check ? `Video check: ${check.status}.` : "Video check done.");
            await openStory(current.id);
        } catch (error) {
            status(error.message);
        }
    }

    async function setVideoException(grant) {
        if (!current) {
            return;
        }
        const note = $("deskNote").value.trim();
        if (grant && !note) {
            status("Write in the note which searches were made and why no publisher video is suitable.");
            $("deskNote").focus();
            return;
        }
        if (grant && !window.confirm("Grant an exception so this story can proceed without a video? This is logged under your name.")) {
            return;
        }
        try {
            await api(`/api/editorial/articles/${encodeURIComponent(current.id)}/video-exception`, {
                method: "POST",
                body: JSON.stringify({ grant, revision: current.revision, note })
            });
            $("deskNote").value = "";
            status(grant ? "Video exception granted." : "Video exception revoked.");
            await openStory(current.id);
            loadList();
        } catch (error) {
            status(error.message);
        }
    }

    function renderActions(article) {
        const container = $("deskActions");
        container.replaceChildren();

        for (const definition of ACTIONS) {
            if (!definition.from.includes(article.status) || !roles.includes(definition.role)) {
                continue;
            }

            const button = element("button", definition.label, definition.action === "approve" || definition.action === "publish" ? "advertising-submit" : "editor-secondary-button");
            button.type = "button";
            button.addEventListener("click", function () {
                runAction(definition);
            });
            container.appendChild(button);
        }

        const comment = element("button", "Add comment", "editor-secondary-button");
        comment.type = "button";
        comment.addEventListener("click", addComment);
        container.appendChild(comment);
    }

    function showStory(payload) {
        const article = payload.article;
        current = article;
        story.hidden = false;

        $("deskStoryHeading").textContent = article.title || article.id;
        $("deskStatus").textContent = STATUS_LABELS[article.status] || article.status;
        $("deskStatus").dataset.status = article.status;
        $("deskStoryMeta").textContent =
            `Revision ${article.revision} · last saved by ${article.updatedBy} · ${article.updatedAt.slice(0, 16).replace("T", " ")}` +
            (article.approvedRevision ? ` · revision ${article.approvedRevision} approved by ${article.approvedBy}` : "");

        $("deskId").value = article.id;
        $("deskId").readOnly = true;
        $("deskTitle").value = article.title;
        $("deskDescription").value = article.description;
        $("deskCategory").value = article.category;
        $("deskTopics").querySelectorAll("input").forEach(function (box) {
            box.checked = article.topics.includes(box.value);
        });
        $("deskBody").value = serializeBody(article.content);
        $("deskSources").value = serializeSources(article.content);
        $("deskImageUrl").value = article.image.url || "";
        $("deskImageAlt").value = article.image.alt || "";
        $("deskImageCredit").value = article.image.creditText || "";
        $("deskImageCreditUrl").value = article.image.creditUrl || "";
        $("deskImageRights").value = article.image.rights || "unverified";
        $("deskNotes").value = article.researchNotes || "";
        $("deskAiAssisted").checked = Boolean(article.aiAssisted);

        const locked = article.status === "published" || article.status === "rejected";
        $("deskForm").querySelectorAll("input, textarea, select, button").forEach(function (control) {
            if (control.id !== "deskId") {
                control.disabled = locked;
            }
        });

        const readiness = $("deskReadiness");
        readiness.replaceChildren();
        (payload.readiness || []).forEach(function (problem) {
            readiness.appendChild(element("li", problem));
        });
        if (payload.readiness && payload.readiness.length === 0) {
            readiness.appendChild(element("li", "Ready for review."));
        }

        const history = $("deskHistory");
        history.replaceChildren();
        (payload.events || []).forEach(function (event) {
            const transition = event.toStatus && event.fromStatus !== event.toStatus
                ? ` → ${STATUS_LABELS[event.toStatus] || event.toStatus}`
                : "";
            const item = element("li", `${event.createdAt.slice(0, 16).replace("T", " ")} · ${event.actor} · ${event.action.replace(/_/g, " ")}${transition}${event.revision ? ` (rev ${event.revision})` : ""}`);
            if (event.note) {
                item.appendChild(element("p", event.note, "desk-history-note"));
            }
            history.appendChild(item);
        });

        renderPreview(article);
        renderVideos(article, payload.video || "unchecked");
        renderActions(article);

        $("deskExport").hidden = true;
        if (article.status === "published") {
            api(`/api/editorial/articles/${encodeURIComponent(article.id)}/export`)
                .then(function (result) {
                    $("deskExportOutput").value = JSON.stringify(result.record, null, 4);
                    $("deskExport").hidden = false;
                })
                .catch(function () {});
        }
    }

    async function openStory(id) {
        try {
            showStory(await api(`/api/editorial/articles/${encodeURIComponent(id)}`));
            story.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (error) {
            status(error.message);
        }
    }

    function collect() {
        return {
            title: $("deskTitle").value.trim(),
            description: $("deskDescription").value.trim(),
            category: $("deskCategory").value,
            topics: [...$("deskTopics").querySelectorAll("input:checked")].map(function (box) {
                return box.value;
            }).filter(function (slug) {
                return slug !== $("deskCategory").value;
            }),
            content: [...parseBody($("deskBody").value), ...parseSources($("deskSources").value)],
            image: {
                url: $("deskImageUrl").value.trim(),
                alt: $("deskImageAlt").value.trim(),
                creditText: $("deskImageCredit").value.trim(),
                creditUrl: $("deskImageCreditUrl").value.trim(),
                rights: $("deskImageRights").value
            },
            researchNotes: $("deskNotes").value,
            aiAssisted: $("deskAiAssisted").checked
        };
    }

    async function save(event) {
        event.preventDefault();
        const fields = collect();

        try {
            let result;
            if (current) {
                result = await api(`/api/editorial/articles/${encodeURIComponent(current.id)}`, {
                    method: "PUT",
                    body: JSON.stringify({ revision: current.revision, ...fields })
                });
                status(result.article.status === "draft" && (current.status === "approved" || current.status === "awaiting_approval")
                    ? "Saved. Because the story changed, it is back in Draft and needs to be submitted and approved again."
                    : `Saved as revision ${result.article.revision}.`);
            } else {
                result = await api("/api/editorial/articles", {
                    method: "POST",
                    body: JSON.stringify({ id: $("deskId").value.trim(), status: "researching", ...fields })
                });
                status("Story created in Researching.");
            }
            await openStory(result.article.id);
            loadList();
        } catch (error) {
            status(error.message);
        }
    }

    async function runAction(definition) {
        if (!current) {
            return;
        }
        const note = $("deskNote").value.trim();

        if (definition.note && !note) {
            status("Add a note explaining what needs to change or why.");
            $("deskNote").focus();
            return;
        }
        if (definition.confirm && !window.confirm(definition.confirm)) {
            return;
        }

        try {
            await api(`/api/editorial/articles/${encodeURIComponent(current.id)}/transition`, {
                method: "POST",
                body: JSON.stringify({ action: definition.action, revision: current.revision, note })
            });
            $("deskNote").value = "";
            status(`${definition.label}: done.`);
            await openStory(current.id);
            loadList();
        } catch (error) {
            status(error.problems && error.problems.length ? `Not ready: ${error.problems.join(" ")}` : error.message);
        }
    }

    async function addComment() {
        const note = $("deskNote").value.trim();
        if (!current || !note) {
            status("Write a comment first.");
            return;
        }
        try {
            await api(`/api/editorial/articles/${encodeURIComponent(current.id)}/comments`, {
                method: "POST",
                body: JSON.stringify({ note })
            });
            $("deskNote").value = "";
            openStory(current.id);
        } catch (error) {
            status(error.message);
        }
    }

    function newStory() {
        current = null;
        story.hidden = false;
        $("deskForm").reset();
        $("deskForm").querySelectorAll("input, textarea, select, button").forEach(function (control) {
            control.disabled = false;
        });
        $("deskId").readOnly = false;
        $("deskStoryHeading").textContent = "New story";
        $("deskStatus").textContent = "Not saved";
        $("deskStoryMeta").textContent = "Saving creates the story in Researching. It cannot appear on the site until an approver approves and publishes it.";
        ["deskReadiness", "deskActions", "deskPreview", "deskHistory", "deskVideos", "deskVideoBadge"].forEach(function (id) {
            $(id).replaceChildren();
        });
        $("deskVideoCheck").disabled = true;
        $("deskVideoException").hidden = true;
        $("deskExport").hidden = true;
        $("deskId").focus();
    }

    // ------------------------------------------------------
    // Import prepared drafts (bundle from scripts/import-drafts.mjs).
    // Uses the same signed-in API as everything else on this screen and only
    // ever creates Draft stories; see js/draft-import.js.
    // ------------------------------------------------------

    const importer = window.MantechDraftImport;
    let importBundle = null;
    const IMPORT_LABELS = {
        create: "Will import",
        created: "Imported as Draft",
        exists: "Already in the desk (left unchanged)",
        blocked: "Not imported: not ready",
        failed: "Failed"
    };

    function renderImportPlan(items) {
        const list = $("deskImportPlan");
        list.replaceChildren();
        items.forEach(function (item) {
            const row = element("li", "", "desk-import-item");
            row.dataset.action = item.action;
            row.append(element("strong", IMPORT_LABELS[item.action] || item.action));
            row.append(element("span", ` ${item.title || item.id || item.fileName} `));
            row.append(element("code", item.id || item.fileName));
            if (item.result && item.action === "failed") {
                row.append(element("span", ` (${item.result})`));
            }
            const notes = [...(item.problems || []), ...(item.warnings || []).map(function (warning) { return `Note: ${warning}`; })];
            if (notes.length) {
                const detail = element("ul");
                notes.forEach(function (note) {
                    detail.append(element("li", note));
                });
                row.append(detail);
            }
            list.append(row);
        });
        const summary = importer.summarise(items);
        $("deskImportSummary").textContent = `${summary.total} drafts: ${summary.planned} to import, ${summary.created} imported, ${summary.exists} already in the desk, ${summary.blocked} not ready, ${summary.failed} failed.`;
    }

    async function existingStoryIds() {
        const payload = await api("/api/editorial/articles");
        return payload.articles.map(function (article) {
            return article.id;
        });
    }

    async function prepareImport(file) {
        importBundle = null;
        $("deskImportRun").disabled = true;
        $("deskImportPlan").replaceChildren();
        if (!file) {
            $("deskImportSummary").textContent = "";
            return;
        }
        try {
            const bundle = JSON.parse(await file.text());
            if (!bundle || bundle.kind !== "mantech-draft-import" || !Array.isArray(bundle.entries)) {
                throw new Error("This is not a draft bundle. Make one with node scripts/import-drafts.mjs --bundle drafts-bundle.json.");
            }
            const categorySlugs = typeof categoryTaxonomy === "undefined" ? [] : categoryTaxonomy.map(function (category) { return category.slug; });
            const plan = importer.planImport(bundle.entries, await existingStoryIds(), categorySlugs.length ? { categories: categorySlugs } : undefined);
            importBundle = { entries: bundle.entries, plan };
            renderImportPlan(plan);
            (bundle.blocked || []).forEach(function (item) {
                const row = element("li", "", "desk-import-item");
                row.dataset.action = "blocked";
                row.append(element("strong", "Left out of the bundle: "), element("code", item.id || item.fileName), element("span", ` ${(item.problems || []).join(" ")}`));
                $("deskImportPlan").append(row);
            });
            $("deskImportRun").disabled = !plan.some(function (item) { return item.action === "create"; });
        } catch (error) {
            $("deskImportSummary").textContent = error.message;
        }
    }

    async function runDraftImport() {
        if (!importBundle) {
            return;
        }
        const toImport = importBundle.plan.filter(function (item) { return item.action === "create"; }).length;
        if (!window.confirm(`Create ${toImport} stories as unapproved Drafts? Nothing will be submitted, approved or published.`)) {
            return;
        }
        $("deskImportRun").disabled = true;
        $("deskImportFile").disabled = true;
        status("Importing drafts…");
        try {
            const results = await importer.runImport(importBundle.entries, importBundle.plan, async function (payload) {
                try {
                    const body = await api("/api/editorial/articles", { method: "POST", body: JSON.stringify(payload) });
                    return { status: 201, body };
                } catch (error) {
                    // No status means the session was missing before the request was sent.
                    return { status: error.status || 401, body: { error: { message: error.message } } };
                }
            }, function () {
                status("Importing drafts…");
            });
            renderImportPlan(results);
            const summary = importer.summarise(results);
            status(`Import finished: ${summary.created} imported as Draft, ${summary.exists} already in the desk, ${summary.blocked} not ready, ${summary.failed} failed.`);
            importBundle = null;
            loadList();
        } catch (error) {
            status(error.message);
        } finally {
            $("deskImportFile").disabled = false;
        }
    }

    async function start() {
        try {
            const me = await api("/api/editorial/me");
            roles = me.roles;

            if (!me.databaseConfigured) {
                desk.hidden = false;
                $("deskRole").textContent = "The editorial database is not configured yet, so stories cannot be saved. See cloudflare-api/README.md.";
                $("deskNew").disabled = true;
                return;
            }

            $("deskRole").textContent = roles.includes("approver")
                ? "You are an approver: you can review, request changes, approve, reject and publish."
                : "You are an editor: you can research, draft and submit stories. An approver must approve them.";
            desk.hidden = false;
            loadList();
        } catch (error) {
            status(error.message);
        }
    }

    fillCategoryControls();
    $("deskFilter").addEventListener("change", loadList);
    $("deskNew").addEventListener("click", newStory);
    $("deskImportOpen").addEventListener("click", function () {
        const panel = $("deskImport");
        panel.hidden = !panel.hidden;
        $("deskImportOpen").setAttribute("aria-expanded", String(!panel.hidden));
        if (!importer) {
            $("deskImportSummary").textContent = "The import helper (js/draft-import.js) did not load.";
        }
    });
    $("deskImportFile").addEventListener("change", function (event) {
        prepareImport(event.target.files && event.target.files[0]);
    });
    $("deskImportRun").addEventListener("click", runDraftImport);
    $("deskForm").addEventListener("submit", save);
    $("deskVideoCheck").addEventListener("click", checkVideos);
    $("deskVideoExceptionGrant").addEventListener("click", function () {
        setVideoException(true);
    });
    $("deskVideoExceptionRevoke").addEventListener("click", function () {
        setVideoException(false);
    });
    $("deskBody").addEventListener("input", function () {
        renderPreview({ ...collect(), title: $("deskTitle").value });
    });

    document.addEventListener("mantech:editor-ready", start);
    document.addEventListener("mantech:draft-saved", function (event) {
        loadList();
        openStory(event.detail.id);
    });

})();
