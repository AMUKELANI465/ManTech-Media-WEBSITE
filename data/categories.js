// ==========================================================
// CATEGORY TAXONOMY — shared by the browser, the build script
// (scripts/build-site.js) and the validator.
// ==========================================================
// An article belongs to a category when:
//   - its "category" field is that category's slug (its primary home), or
//   - its optional "topics" array lists that slug, or
//   - the category is the parent of the article's primary category
//     (every Premier League story also appears under Football).
//
// Categories with no published articles are never linked in the navigation,
// get no generated page and are left out of the sitemap, so readers and
// crawlers never land on an empty section.
//
// "nav: true" marks the primary sections shown in the header (when they have
// stories). Everything else appears in the "Topics" menus.
// ==========================================================

const categoryTaxonomy = [
    {
        slug: "news",
        name: "News",
        title: "News",
        nav: true,
        description: "Technology news and the context behind it: what happened, why it matters and what is still unconfirmed."
    },
    {
        slug: "artificial-intelligence",
        name: "AI",
        title: "Artificial Intelligence",
        nav: true,
        description: "AI models, policy and products, explained without the hype, with attention to what it means for South Africa."
    },
    {
        slug: "apple",
        name: "Apple",
        title: "Apple",
        nav: true,
        description: "Apple's products, software and strategy, and what they mean for buyers in South Africa."
    },
    {
        slug: "devices",
        name: "Devices",
        title: "Devices & Technology",
        nav: true,
        description: "Phones, computers, wearables and the connectivity they depend on."
    },
    {
        slug: "business",
        name: "Business",
        title: "Business & Startups",
        nav: true,
        description: "The companies, results, deals and startups shaping the technology economy."
    },
    {
        slug: "south-africa",
        name: "South Africa",
        title: "South Africa",
        nav: true,
        description: "Technology policy, telecoms, companies and innovation in South Africa."
    },
    {
        slug: "football",
        name: "Football",
        title: "Football",
        nav: true,
        description: "Verified football reporting and analysis, from the Premier League and Champions League to Bafana Bafana, the PSL and African football."
    },
    {
        slug: "premier-league",
        name: "Premier League",
        title: "Premier League",
        parent: "football",
        description: "Premier League results, clubs, players and analysis."
    },
    {
        slug: "champions-league",
        name: "Champions League",
        title: "Champions League",
        parent: "football",
        description: "The UEFA Champions League: results, clubs and the stories behind them."
    },
    {
        slug: "african-football",
        name: "African Football",
        title: "African Football",
        parent: "football",
        description: "CAF competitions, African national teams and African players at home and abroad."
    },
    {
        slug: "south-african-football",
        name: "South African Football",
        title: "South African Football",
        parent: "football",
        description: "Bafana Bafana, Banyana Banyana, the Betway Premiership and South African clubs."
    },
    {
        slug: "international-football",
        name: "International Football",
        title: "International Football",
        parent: "football",
        description: "National-team football, FIFA competitions and major international developments."
    },
    {
        slug: "transfers",
        name: "Transfers",
        title: "Transfers",
        parent: "football",
        description: "Confirmed transfers, clearly separated from reports and rumours."
    },
    {
        slug: "football-analysis",
        name: "Football Analysis",
        title: "Football Analysis",
        parent: "football",
        description: "Tactics, data and the business of football."
    },
    {
        slug: "robotics",
        name: "Robotics",
        title: "Robotics",
        description: "Robots in research, industry and everyday life, and what they can and cannot do yet."
    },
    {
        slug: "software-development",
        name: "Software & Development",
        title: "Software & Development",
        description: "Software, developer tools and how software gets built."
    },
    {
        slug: "ev-mobility",
        name: "EVs & Mobility",
        title: "Electric Vehicles & Mobility",
        description: "Electric vehicles, batteries, transport technology and the future of getting around."
    },
    {
        slug: "african-innovation",
        name: "African Innovation",
        title: "African Innovation",
        description: "Founders, researchers and companies building technology across Africa."
    },
    {
        slug: "science-emerging-tech",
        name: "Science & Emerging Tech",
        title: "Science & Emerging Technology",
        description: "Space, energy, computing and research that may shape technology next."
    }
];

function getCategory(slug) {
    return categoryTaxonomy.find(function (category) {
        return category.slug === slug;
    }) || null;
}

function articleInCategory(article, slug) {
    if (!article) {
        return false;
    }

    if (article.category === slug) {
        return true;
    }

    if (Array.isArray(article.topics) && article.topics.includes(slug)) {
        return true;
    }

    const primary = getCategory(article.category);

    if (primary && primary.parent === slug) {
        return true;
    }

    return Array.isArray(article.topics) && article.topics.some(function (topic) {
        const topicCategory = getCategory(topic);
        return Boolean(topicCategory && topicCategory.parent === slug);
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { categoryTaxonomy, getCategory, articleInCategory };
}
