import { z } from "zod";

// Keep in sync with data/categories.js in the website (test/schemas.test.js checks).
const categories = /** @type {const} */ ([
    "news",
    "artificial-intelligence",
    "apple",
    "devices",
    "business",
    "south-africa",
    "football",
    "premier-league",
    "champions-league",
    "african-football",
    "south-african-football",
    "international-football",
    "transfers",
    "football-analysis",
    "robotics",
    "software-development",
    "ev-mobility",
    "african-innovation",
    "science-emerging-tech"
]);

export const categoryNames = /** @type {Record<string, string>} */ ({
    "news": "News",
    "artificial-intelligence": "AI",
    "apple": "Apple",
    "devices": "Devices",
    "business": "Business",
    "south-africa": "South Africa",
    "football": "Football",
    "premier-league": "Premier League",
    "champions-league": "Champions League",
    "african-football": "African Football",
    "south-african-football": "South African Football",
    "international-football": "International Football",
    "transfers": "Transfers",
    "football-analysis": "Football Analysis",
    "robotics": "Robotics",
    "software-development": "Software & Development",
    "ev-mobility": "EVs & Mobility",
    "african-innovation": "African Innovation",
    "science-emerging-tech": "Science & Emerging Tech"
});

const sourceSchema = z.object({
    title: z.string().trim().min(3).max(160),
    url: z.string().trim().url().max(2048).refine(function (value) {
        try {
            const parsedURL = new URL(value);
            return parsedURL.protocol === "https:" &&
                parsedURL.username === "" &&
                parsedURL.password === "";
        } catch {
            return false;
        }
    }, "Source URLs must use HTTPS."),
    notes: z.string().trim().min(80).max(2500)
}).strict();

export const draftRequestSchema = z.object({
    topic: z.string().trim().min(20).max(500),
    category: z.enum(categories),
    sources: z.array(sourceSchema).min(1).max(5)
}).strict().superRefine(function (value, context) {
    const notesLength = value.sources.reduce(function (total, source) {
        return total + source.notes.length;
    }, 0);

    if (notesLength > 9000) {
        context.addIssue({
            code: "custom",
            message: "Source notes must total no more than 9,000 characters.",
            path: ["sources"]
        });
    }
});

export const enquirySchema = z.object({
    companyName: z.string().trim().min(2).max(120),
    contactPerson: z.string().trim().min(2).max(120),
    businessEmail: z.string().trim().email().max(254),
    advertisingInterest: z.enum([
        "Website banner advertising",
        "Sponsored article",
        "Featured company profile",
        "Newsletter sponsorship",
        "LinkedIn campaign",
        "Technology product feature",
        "Startup or brand visibility",
        "Other partnership"
    ]),
    campaignDescription: z.string().trim().min(20).max(2000),
    advertisingBudget: z.string().trim().max(100),
    website: z.string().max(200),
    turnstileToken: z.string().trim().min(1).max(2048)
}).strict();

const generatedBlockSchema = z.object({
    type: z.enum(["paragraph", "heading"]),
    text: z.string().trim().min(40).max(1000)
}).strict();

export const generatedDraftSchema = z.object({
    title: z.string().trim().min(10).max(120),
    description: z.string().trim().min(50).max(160),
    blocks: z.array(generatedBlockSchema).min(5).max(20),
    editorialChecks: z.array(z.string().trim().min(5).max(240)).min(1).max(8)
}).strict();

/**
 * @param {import("zod").infer<typeof generatedDraftSchema>} output
 * @param {import("zod").infer<typeof draftRequestSchema>} input
 * @param {string} publishedOn
 */
export function buildDraftRecord(output, input, publishedOn) {
    const paragraphCount = output.blocks.filter(function (block) {
        return block.type === "paragraph";
    }).length;
    const headingCount = output.blocks.filter(function (block) {
        return block.type === "heading";
    }).length;

    if (paragraphCount < 4 || paragraphCount > 14 || headingCount < 1 || headingCount > 5) {
        throw new Error("Generated story must contain 4-14 paragraphs and 1-5 headings.");
    }

    const bodyWordCount = output.blocks
        .filter(function (block) {
            return block.type === "paragraph";
        })
        .reduce(function (total, block) {
            return total + block.text.split(/\s+/).filter(Boolean).length;
        }, 0);
    const readMinutes = Math.max(1, Math.ceil(bodyWordCount / 200));
    const slug = output.title
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 70)
        .replace(/-+$/g, "");

    if (!slug) {
        throw new Error("Generated story title did not produce a valid article ID.");
    }

    return {
        id: slug,
        title: output.title,
        description: output.description,
        category: input.category,
        categoryName: categoryNames[input.category],
        date: publishedOn,
        readTime: `${readMinutes} min read`,
        image: "",
        content: [
            ...output.blocks,
            ...input.sources.map(function (source) {
                return {
                    type: "source",
                    text: source.title,
                    url: source.url
                };
            })
        ]
    };
}

export { categories };
