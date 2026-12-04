// ==========================================================
// RETIRED STORIES — old story IDs and the current story that replaced them.
// ==========================================================
// Only genuine replacements belong here (the new story covers the old one's
// subject). scripts/build-site.js writes a noindex forwarding page at each
// old /articles/<id>/ address, and js/article.js forwards old ?id= links.
// Rebuild after editing: node scripts/build-site.js
// ==========================================================

const retiredStories = {
    // Until 31 October 2026 this URL carried the Mistral Large 4 report.
    "ai-changing-software-development": "mistral-large-4-open-weight",
    // Merged on 4 December 2026, approved by the editor.
    "iphone-duo-folding-screen-repairs": "foldable-phone-repairability",
    "vodacom-ai-and-enterprise-controls": "jse-ai-agent-controls",
    "memory-crunch-phone-prices": "samsung-memory-record-profit"
};
