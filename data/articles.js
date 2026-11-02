// Stories are original editorial summaries. Each story links to reporting or
// primary sources; image credits link to the publisher or image provider.
// Update dates and availability when stories change or are corrected.

console.log("Mantech articles data loaded.");

const articles = [
    // ============================== NEWS ==============================
    {
        id: "tesla-roadster-flying-claim",
        title: "Musk's 'Flying Car' Is a Rocket-Assisted Roadster Demo",
        description: "Tesla's October Roadster demonstration was dramatic. The harder questions are what actually flew, who can use it, and what remains a promise.",
        category: "news",
        categoryName: "News",
        date: "2026-10-16",
        readTime: "5 min read",
        image: "https://assets3.cbsnewsstatic.com/hub/i/r/2026/10/16/613c6d1a-f6da-4dec-a998-fe18b329395c/thumbnail/620x369/729508ac4e617a39b32207b707fe31ff/tesla-roadster.jpg",
        imageCredit: { text: "Tesla handout via Reuters, hosted by CBS News", url: "https://www.cbsnews.com/news/tesla-roadster-debut-elon-musk-flying-cars-are-real/" },
        content: [
            { type: "paragraph", text: "The clip looks like a science-fiction trailer: a Roadster climbs a curved ramp, flips through the air and lands on its wheels. At an October 15 event in Texas, Elon Musk called it proof that flying cars are real. The car was remotely controlled, the ramp helped launch it, and the demonstration used high-pressure gas thrusters." },
            { type: "heading", text: "A spectacular demo is not an aircraft certification" },
            { type: "paragraph", text: "The Guardian and CBS News report that Tesla's proposed rocket-equipped model is not approved for public-road use; the FAA told CBS the vehicle does not meet its definition of an aircraft. Musk cautioned that the prototype may not be legal in every jurisdiction. Tesla has discussed production in 2028, but the timeline, price and flight system remain company claims, not a delivered consumer product." },
            { type: "paragraph", text: "It is still an intriguing engineering story. SpaceX hardware appearing on a Tesla is a striking crossover, and a controlled stunt can test ideas ordinary cars cannot. But it does not solve the everyday problems behind flying cars: safe take-off and landing, noise, weather, air-traffic control and regulation. For now, the honest description is a rocket-assisted Roadster demonstration, not a car that can replace the school run." },
            { type: "source", text: "CBS News / AFP: With Tesla Roadster debut, Elon Musk shows 'flying cars are real' (October 16, 2026)", url: "https://www.cbsnews.com/news/tesla-roadster-debut-elon-musk-flying-cars-are-real/" },
            { type: "source", text: "The Guardian: Elon Musk reveals 'world's first flying car' at Tesla event (October 16, 2026)", url: "https://www.theguardian.com/technology/2026/oct/16/elon-musk-reveals-worlds-first-flying-car-spacex" }
        ]
    },
    {
        id: "mistral-large-4-open-weight",
        title: "Mistral Large 4 Makes a Big Open-Weight Promise, With One Important Asterisk",
        description: "Mistral has opened a preview of its trillion-parameter model, but the weights are promised later, after more safety testing.",
        category: "news",
        categoryName: "News",
        date: "2026-10-06",
        readTime: "4 min read",
        image: "https://mistral.ai/images/heros/hero-ml4@2x.jpg",
        imageCredit: { text: "Mistral Large 4, Mistral AI", url: "https://mistral.ai/news/mistral-large-4/" },
        content: [
            { type: "paragraph", text: "Mistral's newest model arrives with a familiar AI-lab tension: the company is talking about openness while keeping the most important part under wraps for now. Large 4 is available as a public preview, but Mistral says it plans to release the weights only after a period of red-teaming with cybersecurity researchers, selected partners and public authorities." },
            { type: "heading", text: "Preview access is not the same as open weights" },
            { type: "paragraph", text: "Mistral describes Large 4 as a trillion-parameter multimodal model with 52 billion active parameters, trained on 3,800 Nvidia Grace Blackwell GPUs in European data centres. Those specifications and performance comparisons come from the company. Until weights and licensing terms are actually published, developers cannot independently inspect or self-host the model as they can with an openly released checkpoint." },
            { type: "paragraph", text: "The delay may be a meaningful safety decision, particularly for a model the company says is strong at cybersecurity tasks. It also leaves buyers with practical questions: what will inference cost, how will independent testing compare it with competitors, and will the promised release arrive on schedule? The open-weight story is not finished yet." },
            { type: "source", text: "Mistral AI: Introducing Mistral Large 4 (October 6, 2026)", url: "https://mistral.ai/news/mistral-large-4/" }
        ]
    },
    {
        id: "binance-6-billion-security-lesson",
        title: "The Binance Breach Was a Reminder That Crypto Security Is More Than a Key",
        description: "Investigators say the theft began with access to an engineer's laptop and a system that could authorize withdrawals. Attribution is not settled.",
        category: "news",
        categoryName: "News",
        date: "2026-10-30",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2023/03/bitcoin-1500-800-1024x546.jpg",
        imageCredit: { text: "Bitcoin illustration, TechCentral", url: "https://techcentral.co.za/binance-hack-6-3-billion-biggest-crypto-heist/287829/" },
        content: [
            { type: "paragraph", text: "A reported US$6.3 billion theft from Binance is enormous, but the detail that matters to security teams is more ordinary: investigators say a compromised engineer's laptop may have helped an attacker reach a service able to submit withdrawals. Binance says it found no evidence that private keys were leaked. That distinction points to the control system around a key, not simply the key itself." },
            { type: "heading", text: "The chain may be intact while the process fails" },
            { type: "paragraph", text: "TechCentral's reporting cites blockchain analysts who traced rapid transfers across multiple networks and says Binance committed to cover customer losses. Analysts have proposed a North Korean link, but Binance has not publicly named an attacker and government confirmation was not available at publication. The attribution should be treated as an assessment, not an established fact." },
            { type: "paragraph", text: "For any organisation that can move money automatically, the useful lesson is to separate development machines from production systems and require independent approval for high-impact actions. For customers, an exchange's promise that funds are safe is not the same as control of assets in a personal wallet. Self-custody reduces platform exposure but transfers backup responsibility to the owner." },
            { type: "source", text: "TechCentral / Reuters: Binance hit by $6.3-billion hack (October 30, 2026)", url: "https://techcentral.co.za/binance-hack-6-3-billion-biggest-crypto-heist/287829/" },
            { type: "source", text: "TechCentral: Crypto's biggest heist exposes the weak link in exchange security (October 30, 2026)", url: "https://techcentral.co.za/binance-heist-weak-link-crypto-exchange-security/287862/" }
        ]
    },
    {
        id: "starlink-ads-surveillance",
        title: "How Ordinary Online Ads May Have Been Used to Track Starlink Users",
        description: "Researchers and investigators describe a troubling ad-tech trail, while key attribution claims remain contested and under investigation.",
        category: "news",
        categoryName: "News",
        date: "2026-10-28",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2023/10/starlink-1500-800-1024x546.jpg",
        imageCredit: { text: "Starlink terminal, TechCentral", url: "https://techcentral.co.za/online-ads-hunt-starlink-users/287725/" },
        content: [
            { type: "paragraph", text: "Online advertising auctions are designed to sell attention, not reveal a person's identity. But data exchanged around those auctions can become revealing when collected repeatedly and combined with other signals. A Reuters investigation published by TechCentral reports that researchers believed one ad-tech company was bidding heavily for ads seen by Starlink users, including in countries where the service is restricted." },
            { type: "heading", text: "A reported lead is not a final attribution" },
            { type: "paragraph", text: "The report draws on people familiar with TrendAI's research and on work by Citizen Lab and Confiant. The company named in the investigation did not respond to requests for comment, and SpaceX also did not respond. TrendAI's public report used a codename and did not name the company. The concern is serious, but the public evidence does not settle every question about who collected what data or for whom." },
            { type: "paragraph", text: "The broader point reaches well beyond satellite internet. A stream of routine location and advertising signals can become sensitive when joined together. Users have little visibility into that chain, which makes data minimisation and tighter controls on real-time bidding more than a niche ad-tech debate." },
            { type: "source", text: "TechCentral / Reuters: How online ads were used to hunt Starlink users (October 28, 2026)", url: "https://techcentral.co.za/online-ads-hunt-starlink-users/287725/" }
        ]
    },
    {
        id: "ai-software-clones-business-model",
        title: "AI Is Making Software Clones Easier. That Does Not Make Them Drop-In Replacements.",
        description: "Reverse-engineering tools can reproduce useful features, but compatibility, bugs, data and copyright questions do not disappear.",
        category: "news",
        categoryName: "News",
        date: "2026-10-30",
        readTime: "5 min read",
        image: "https://images.pexels.com/photos/546819/pexels-photo-546819.jpeg",
        imageCredit: { text: "Computer workspace, Pexels (illustrative image)", url: "https://www.pexels.com/photo/turned-on-gray-laptop-computer-546819/" },
        content: [
            { type: "paragraph", text: "A new wave of AI-assisted reverse engineering is making it easier for developers to study how popular programs behave and build alternatives. The appeal is obvious: someone who needs one missing spreadsheet feature may be able to make a small tool instead of buying a full subscription. That is a more grounded promise than an AI that simply recreates all of Office or Photoshop." },
            { type: "heading", text: "A clone can imitate a feature and still fail the workflow" },
            { type: "paragraph", text: "The Conversation, republished by TechCentral, points to familiar obstacles: bugs can be difficult to trace, files may not remain compatible, and a replica will not include a vendor's private datasets or cloud services. There is also a legal line between studying observable behaviour and copying protected code, branding or assets. AI lowers the effort involved; it does not settle those questions." },
            { type: "paragraph", text: "For software companies, the pressure may land first on narrow features that are easy to imitate, rather than entire products. For users, the test is whether a clone handles real files reliably, gets security updates and can be supported when something breaks." },
            { type: "source", text: "TechCentral / The Conversation: Free Office, free Photoshop: AI is breaking Big Tech's business model (October 30, 2026)", url: "https://techcentral.co.za/ai-reverse-engineering-free-office-photoshop-big-tech/287868/" },
            { type: "source", text: "The Conversation: People are using AI to make expensive computer programs free", url: "https://theconversation.com/people-are-using-ai-to-make-expensive-computer-programs-free-this-could-change-everything-294956" }
        ]
    },

    // ============================== APPLE ==============================
    {
        id: "iphone-duo-folding-screen-repairs",
        title: "South African Buyers Should Read the Fine Print on Foldable-Phone Repairs",
        description: "Reports of inner-screen failures have made warranty terms and accidental-damage cover part of the buying decision, not an afterthought.",
        category: "apple",
        categoryName: "Apple",
        date: "2026-10-28",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2026/07/samsung-fold-1500-800-3-1024x546.jpg",
        imageCredit: { text: "Samsung Galaxy Z Fold8, TechCentral", url: "https://techcentral.co.za/hidden-cost-folding-phone-inner-screen/287741/" },
        content: [
            { type: "paragraph", text: "Foldable phones ask buyers to trust a hinge and flexible inner display that is more complicated to repair than a conventional screen. That trust is being tested: early iPhone Duo owners have reported cracks near the fold, and Apple said it was aware of an issue affecting a small number of units. The reports are not proof every device is affected, but they make warranty details worth reading before spending flagship money." },
            { type: "heading", text: "Defects and accidents are treated differently" },
            { type: "paragraph", text: "TechCentral reports that iStore's included protection does not cover accidental damage to the Duo's inner screen, while manufacturing defects remain subject to Apple's warranty. Samsung and Huawei sell separate plans for accidental inner-screen damage, each with its own fees and exclusions. South Africa's Consumer Protection Act may also apply to defects; a retailer's summary is not a substitute for the law or advice about an individual claim." },
            { type: "paragraph", text: "Before buying a foldable, ask for the written local repair price, definition of accidental damage, claim fee and whether a crease-related failure is assessed as a defect. If the answers are vague, compare the cost of cover with a conventional flagship. The repair path is part of the product too." },
            { type: "source", text: "TechCentral: The hidden cost of owning a folding phone (October 28, 2026)", url: "https://techcentral.co.za/hidden-cost-folding-phone-inner-screen/287741/" },
            { type: "source", text: "9to5Mac: Apple responds to reports of iPhone Duo inner-display cracking", url: "https://9to5mac.com/2026/10/26/apple-responds-to-reports-of-iphone-duos-inner-display-cracking/" }
        ]
    },
    {
        id: "macbook-pro-m6-local-ai",
        title: "Apple's New 14-Inch MacBook Pro Puts Local AI in the Upgrade Pitch",
        description: "The M6 model brings a faster chip and longer stated battery life; Apple's benchmark figures still need independent testing.",
        category: "apple",
        categoryName: "Apple",
        date: "2026-10-27",
        readTime: "4 min read",
        image: "https://www.apple.com/newsroom/images/2026/10/apple-introduces-the-new-14-inch-macbook-pro-with-m6/article/Apple-MacBook-Pro-14-in-with-M6-hero-261027_big.jpg.medium.jpg",
        imageCredit: { text: "14-inch MacBook Pro with M6, Apple Newsroom", url: "https://www.apple.com/newsroom/2026/10/apple-introduces-the-new-14-inch-macbook-pro-with-m6/" },
        content: [
            { type: "paragraph", text: "Apple's new 14-inch MacBook Pro is a familiar product with a new emphasis: the M6 chip is being pitched not only for everyday speed, but for running more AI work directly on the laptop. The model starts with 16GB of unified memory, can be configured to 32GB, and Apple says battery life reaches up to 24 hours. Pre-orders opened October 28, with availability scheduled for November 6 in announced markets." },
            { type: "heading", text: "Local processing is useful, but not every feature is local" },
            { type: "paragraph", text: "Running a model on-device can reduce the need to send some prompts to a cloud service, but Apple's release also describes features that depend on Apple Intelligence, language support and system requirements. Siri AI is in beta with a limited set of supported languages. Apple's performance figures are based on its tests, so buyers should wait for independent battery, heat and workload comparisons." },
            { type: "paragraph", text: "The South African price and exact launch availability should be checked locally; Apple's release lists US pricing and selected markets. For an M1 owner, the new memory ceiling may be a more practical question than the headline AI speed." },
            { type: "source", text: "Apple Newsroom: 14-inch MacBook Pro with M6 (October 27, 2026)", url: "https://www.apple.com/newsroom/2026/10/apple-introduces-the-new-14-inch-macbook-pro-with-m6/" }
        ]
    },
    {
        id: "apple-creator-studio-ai-tools",
        title: "Apple Creator Studio Is Adding AI to the Apps Creators Already Use",
        description: "New tools span video editing, image generation and office apps, with beta features and language limits that deserve a closer look.",
        category: "apple",
        categoryName: "Apple",
        date: "2026-10-27",
        readTime: "4 min read",
        image: "https://www.apple.com/newsroom/images/2026/10/apple-creator-studio-adds-powerful-new-ai-features-and-even-more-creative-tools/article/Apple-Creator-Studio-hero-261027_big.jpg.medium.jpg",
        imageCredit: { text: "Apple Creator Studio, Apple Newsroom", url: "https://www.apple.com/newsroom/2026/10/apple-creator-studio-adds-powerful-new-ai-features-and-even-more-creative-tools/" },
        content: [
            { type: "paragraph", text: "Apple is threading new AI tools through its creative subscription instead of launching one standalone assistant. The update adds text-directed image edits in Pixelmator Pro, new Final Cut Pro integrations, and beta assistants in Logic Pro, Keynote, Pages and Numbers. The attraction is convenience: the tools sit inside familiar apps, where a user already has a project open." },
            { type: "heading", text: "The useful details are in the footnotes" },
            { type: "paragraph", text: "Apple says several assistants are available in US English and require compatible, current operating systems. Some features use a mix of Apple-built and third-party models, and the subscription is US$12.99 monthly or US$129 annually in Apple's announcement. South African customers should compare the local price and check whether new functions work in their preferred language." },
            { type: "paragraph", text: "There is a real workflow question here: can an assistant make a rough first edit faster without making it harder to understand what changed? Apple's release describes capabilities, not independent reviews of accuracy or creative quality. Try the feature against a manual workflow and measure the time spent checking the result." },
            { type: "source", text: "Apple Newsroom: Apple Creator Studio adds new AI features (October 27, 2026)", url: "https://www.apple.com/newsroom/2026/10/apple-creator-studio-adds-powerful-new-ai-features-and-even-more-creative-tools/" }
        ]
    },
    {
        id: "imac-m6-siri-ai",
        title: "The New iMac Is an AI Desktop First, and a Family Computer Second",
        description: "Apple's M6 iMac gains more cores and on-device AI features, while regional availability and independent tests remain open questions.",
        category: "apple",
        categoryName: "Apple",
        date: "2026-10-27",
        readTime: "4 min read",
        image: "https://www.apple.com/newsroom/images/2026/10/apple-unveils-new-imac-with-m6/article/Apple-iMac-with-M6-hero-261027_big.jpg.medium.jpg",
        imageCredit: { text: "iMac with M6, Apple Newsroom", url: "https://www.apple.com/newsroom/2026/10/apple-unveils-new-imac-with-m6/" },
        content: [
            { type: "paragraph", text: "The new iMac keeps its familiar all-in-one shape and seven-colour palette, but Apple is asking buyers to notice what happens inside it. The M6 version adds CPU and GPU cores, faster connectivity and a stronger on-device AI pitch. Pre-orders began October 28 in 35 markets, with deliveries scheduled from November 6. The US starting price is US$1,499; that is not a South African price." },
            { type: "heading", text: "Apple's numbers are a starting point" },
            { type: "paragraph", text: "Apple advertises large improvements over M1 and M4 systems, including faster local AI processing. The results are company benchmarks, and the comparison changes depending on configuration. Independent reviews will need to test whether base memory and storage suit the workflows being advertised, especially when users run local models alongside creative apps." },
            { type: "paragraph", text: "The bigger decision is whether an all-in-one is the right form factor. A built-in display keeps a setup tidy, but upgrades are limited compared with a desktop tower. If Siri features are the main draw, check language and region support first; a launch headline does not guarantee every AI feature is active in every market." },
            { type: "source", text: "Apple Newsroom: iMac with M6 (October 27, 2026)", url: "https://www.apple.com/newsroom/2026/10/apple-unveils-new-imac-with-m6/" }
        ]
    },
    {
        id: "ipad-mini-oled-ai",
        title: "The iPad Mini's OLED Upgrade Is About More Than a Brighter Screen",
        description: "Apple's smaller tablet gains an 8.5-inch OLED display, a faster chip and new connectivity, but the US launch price is steep.",
        category: "apple",
        categoryName: "Apple",
        date: "2026-10-26",
        readTime: "4 min read",
        image: "https://www.apple.com/newsroom/images/2026/10/apple-gives-ipad-mini-its-biggest-update-ever/article/Apple-iPad-mini-hero-261026_big.jpg.medium.jpg",
        imageCredit: { text: "iPad mini, Apple Newsroom", url: "https://www.apple.com/newsroom/2026/10/apple-gives-ipad-mini-its-biggest-update-ever/" },
        content: [
            { type: "paragraph", text: "Apple's redesigned iPad mini is still small enough to hold in one hand, but its screen is no longer a compromise by default. The new model moves to an 8.5-inch OLED panel, adds an A20 Pro chip and gets Wi-Fi 7, Bluetooth 6 and a landscape-facing front camera. Apple says it is 5.4mm thin and IP67-rated; the company notes water resistance can fade with normal wear." },
            { type: "heading", text: "Portability now comes with a premium" },
            { type: "paragraph", text: "The US starting price is US$699 for Wi-Fi and US$849 for cellular. The device is available to pre-order from October 28 in selected markets, with availability from November 6. South African buyers should check local stock, warranty, cellular bands and accessory pricing before comparing it with an iPad Air or compact laptop." },
            { type: "paragraph", text: "The faster chip and OLED panel may matter most to people who use the mini for drawing, reading, field work or travel. Apple's claims about AI and graphics need independent tests, and Siri AI remains beta with language and regional limitations. The appeal is still a capable iPad that does not ask you to carry a large one." },
            { type: "source", text: "Apple Newsroom: iPad mini update (October 26, 2026)", url: "https://www.apple.com/newsroom/2026/10/apple-gives-ipad-mini-its-biggest-update-ever/" }
        ]
    },

    // ============================== DEVICES ==============================
    {
        id: "foldable-phone-repairability",
        title: "A Foldable Phone's Most Important Spec May Be Its Repair Plan",
        description: "New foldables make a strong case for portability. In South Africa, inner-screen repair costs are part of the purchase price.",
        category: "devices",
        categoryName: "Devices",
        date: "2026-10-28",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2026/07/samsung-fold-1500-800-3-1024x546.jpg",
        imageCredit: { text: "Samsung Galaxy Z Fold8, TechCentral", url: "https://techcentral.co.za/hidden-cost-folding-phone-inner-screen/287741/" },
        content: [
            { type: "paragraph", text: "A foldable's large inner screen is its party trick and its most delicate component. Recent reports of cracking near the crease have brought a less glamorous question into focus: what happens when the screen needs repair? In South Africa, local cover plans, claim fees and replacement prices differ by brand, and some figures have not yet been published." },
            { type: "heading", text: "Warranty cover is not the same as damage cover" },
            { type: "paragraph", text: "TechCentral's comparison says Samsung's Galaxy Z Fold8 warranty covers manufacturing defects but excludes drops and pressure cracks classified by Samsung. Samsung Care+ covers accidental inner-screen damage under specified plans, with a claim fee. Huawei's terms also distinguish defects from accidents. Check the current written policy for the exact model and retailer." },
            { type: "paragraph", text: "Ask the retailer to put the repair price, warranty exclusions, turnaround time and insurance excess in writing. If a foldable will be your only phone, consider what you would do if it were away for repair. A reliable service path is harder to see in a shop than the display, but it belongs in the decision." },
            { type: "source", text: "TechCentral: The hidden cost of owning a folding phone (October 28, 2026)", url: "https://techcentral.co.za/hidden-cost-folding-phone-inner-screen/287741/" }
        ]
    },
    {
        id: "memory-crunch-phone-prices",
        title: "The AI Memory Boom Could Make Your Next Phone More Expensive",
        description: "Memory makers are benefiting from AI demand, while phone and consumer-electronics businesses face higher component costs.",
        category: "devices",
        categoryName: "Devices",
        date: "2026-10-08",
        readTime: "4 min read",
        image: "https://images.pexels.com/photos/2582937/pexels-photo-2582937.jpeg",
        imageCredit: { text: "Semiconductor components, Pexels (illustrative image)", url: "https://www.pexels.com/" },
        content: [
            { type: "paragraph", text: "The AI boom has a supply-chain bill, and memory is one place it is showing up. Samsung forecast record third-quarter operating profit as demand for conventional DRAM, NAND flash and high-bandwidth memory rose. The same shortage can make life harder for manufacturers that buy memory for phones, PCs and consumer electronics." },
            { type: "heading", text: "The spillover is not automatic, but it is plausible" },
            { type: "paragraph", text: "Reuters reporting via TechCentral says Samsung's mobile division faced higher component costs and analysts expected memory prices to keep rising, though at a slower pace. The report does not say every phone price will increase by a fixed amount. Manufacturers can absorb some costs, change configurations or pass them on, depending on the product and market." },
            { type: "paragraph", text: "For buyers, compare storage tiers and watch discounts rather than panic-buy. If a phone's memory cannot be expanded, choosing the right capacity at purchase matters. For the industry, it is another reminder that data-centre investment can affect devices far from the server rack." },
            { type: "source", text: "TechCentral / Reuters: The memory crunch is making Samsung fabulously rich (October 8, 2026)", url: "https://techcentral.co.za/memory-crunch-samsung-record-profit/287052/" },
            { type: "source", text: "Samsung: Third-quarter 2026 earnings guidance (October 8, 2026)", url: "https://news.samsung.com/global/samsung-electronics-announces-earnings-guidance-for-third-quarter-2026" }
        ]
    },
    {
        id: "south-africa-3g-switch-off-devices",
        title: "South Africa's 3G Switch-Off Is a Phone-Compatibility Story",
        description: "Vodacom says a coordinated shutdown could be possible within 12 to 24 months, but the operator has not announced a final date.",
        category: "devices",
        categoryName: "Devices",
        date: "2026-10-28",
        readTime: "4 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2024/05/cellular-mast-tower-1500-800-1024x546.jpg",
        imageCredit: { text: "Cellular network tower, TechCentral", url: "https://techcentral.co.za/vodacom-3g-switch-off-two-years-kastelic/287751/" },
        content: [
            { type: "paragraph", text: "A 3G shutdown sounds like a network story until an older handset stops connecting. Vodacom's group CTO says the company could be ready to switch off 3G in South Africa within 12 to 24 months, but only if operators coordinate. That is one operator's estimate, not a national shutdown date or a government deadline." },
            { type: "heading", text: "Check the phone, not just the coverage map" },
            { type: "paragraph", text: "Vodacom said devices that cannot use 4G made up slightly below 10% of its South African network at the time of the interview. A 3G-only phone may fall back to 2G after a shutdown, but that is not a reliable substitute for modern data service. Some devices also need compatible voice-over-LTE settings and carrier support to make calls on 4G." },
            { type: "paragraph", text: "If you rely on an older phone, check its LTE bands and VoLTE support with your operator before replacing it. The transition should also account for people who cannot readily afford a new handset and connected devices that still rely on legacy networks." },
            { type: "source", text: "TechCentral: South Africa's 3G networks could go dark within two years (October 28, 2026)", url: "https://techcentral.co.za/vodacom-3g-switch-off-two-years-kastelic/287751/" }
        ]
    },
    {
        id: "satellite-to-phone-spectrum-sa",
        title: "Vodacom Wants South African Spectrum to Reach Phones From Space",
        description: "The proposal could help cover remote areas, but spectrum allocation, handset support and satellite capacity remain hurdles.",
        category: "devices",
        categoryName: "Devices",
        date: "2026-10-29",
        readTime: "4 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2026/10/dejan-kastelic-1500-800-1024x546.jpg",
        imageCredit: { text: "Vodacom CTO Dejan Kastelic, TechCentral", url: "https://techcentral.co.za/vodacom-woan-spectrum-satellite-direct-to-device/287794/" },
        content: [
            { type: "paragraph", text: "Vodacom is asking South Africa's regulator to consider using spectrum once reserved for the wholesale open-access network for satellite-to-phone connectivity. The idea is to let ordinary phones connect directly to satellites where building towers is difficult. Group CTO Dejan Kastelic described it as a route toward broader coverage, not a service already available to customers." },
            { type: "heading", text: "The spectrum is only one part of the link" },
            { type: "paragraph", text: "The proposal depends on Icasa's decisions, international spectrum rules, satellite partnerships and compatible phones. Low-band frequencies can travel farther, but using spectrum for satellites may have a different value and coverage profile from terrestrial networks. Current direct-to-device services also have capacity and handset limitations." },
            { type: "paragraph", text: "For people in remote areas, even basic messaging or emergency coverage could matter. Watch for the regulator's process, operator agreements and a clear list of supported devices before treating this as a near-term coverage fix." },
            { type: "source", text: "TechCentral: Put the Woan's spectrum in orbit, says Vodacom (October 29, 2026)", url: "https://techcentral.co.za/vodacom-woan-spectrum-satellite-direct-to-device/287794/" }
        ]
    },
    {
        id: "nyiko-tut-humanoid-robot",
        title: "Meet Nyiko, the Robot TUT Hopes Will Do More Than Dance",
        description: "The university's Unitree R1 is a platform for robotics research and skills development, not evidence that humanoids are ready for daily work.",
        category: "devices",
        categoryName: "Devices",
        date: "2026-10-30",
        readTime: "4 min read",
        image: "https://www.tut.ac.za/media/tshwane-interim/site-content/images/newsaug/2026/AIHUB_14.jpg",
        imageCredit: { text: "Nyiko, Tshwane University of Technology", url: "https://www.tut.ac.za/newsroom/all-news/2026/meet-nyiko-the-dancing-robot-a-gift-to-robotics-research-and-innovation.php" },
        content: [
            { type: "paragraph", text: "Tshwane University of Technology has added a humanoid robot called Nyiko to its AI Hub. The name means 'gift' in Xitsonga. TUT identifies the machine as a Unitree R1 and says it will support research and skills development alongside its existing Unitree G1 and quadruped robot." },
            { type: "heading", text: "The research is more interesting than the dance clip" },
            { type: "paragraph", text: "TUT says one focus is adaptive decision-making: coordinating movement, perception, computing resources and behaviour as tasks and environments change. The announcement does not claim Nyiko is ready to replace people in factories, hospitals or homes. A demonstration can show movement; it cannot establish reliability, safety or economic value." },
            { type: "paragraph", text: "A local robotics platform can be valuable before it becomes commercially useful. Students and researchers need access to hardware, time to test it and a place to learn from failures. The meaningful milestones will be published research, trained graduates and projects that solve a clearly defined problem in South Africa." },
            { type: "source", text: "Tshwane University of Technology: Meet Nyiko the dancing robot (October 30, 2026)", url: "https://www.tut.ac.za/newsroom/all-news/2026/meet-nyiko-the-dancing-robot-a-gift-to-robotics-research-and-innovation.php" }
        ]
    },

    // ============================== BUSINESS ==============================
    {
        id: "datatec-ai-supercycle",
        title: "AI Is Driving a Tech Boom, but Datatec's Results Show the Fine Print",
        description: "The South African group's results point to stronger infrastructure demand alongside margin pressure, supply constraints and uneven performance.",
        category: "business",
        categoryName: "Business",
        date: "2026-10-29",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2022/08/data-centre-1500-800-1024x546.jpg",
        imageCredit: { text: "Data-centre infrastructure, TechCentral (illustrative)", url: "https://techcentral.co.za/datatec-results-ai-supercycle-jens-montanana/287774/" },
        content: [
            { type: "paragraph", text: "Datatec CEO Jens Montanana says AI has started a new technology 'supercycle', with lasting demand for compute, networking and cybersecurity. The group's numbers offer a textured picture: gross invoiced income rose 18% to US$4.8 billion for the half-year, while adjusted EBITDA increased 17% to US$150.7 million." },
            { type: "heading", text: "Growth can arrive with a squeeze" },
            { type: "paragraph", text: "TechCentral reports that large AI and data-centre orders are contributing to component shortages and pricing pressure. Datatec cited a Brazilian tax ruling as a significant boost to earnings per share, while Latin American operations remained weak. The company's forecast of lasting infrastructure demand is management's view, not a guarantee every division or investor will benefit." },
            { type: "paragraph", text: "AI spending runs through a long supply chain: servers, memory, networking, security and the people who operate them. The less comfortable question is how much demand is durable and how much is a build-out that eventually levels off. Montanana himself says the cycle will peak at some point." },
            { type: "source", text: "TechCentral: AI has started a tech 'supercycle', says Datatec's Jens Montanana (October 29, 2026)", url: "https://techcentral.co.za/datatec-results-ai-supercycle-jens-montanana/287774/" }
        ]
    },
    {
        id: "intel-earnings-bottlenecks",
        title: "Intel's AI Ambitions Are Running Into Old-Fashioned Supply Problems",
        description: "A weaker PC outlook, production constraints and heavy spending weighed on the chipmaker's forecast, despite a stronger reported quarter.",
        category: "business",
        categoryName: "Business",
        date: "2026-10-30",
        readTime: "4 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2025/08/re-lip-bu-tan-1500-800-1024x546.jpg",
        imageCredit: { text: "Intel CEO Lip-Bu Tan, Anna Wang/Reuters via TechCentral", url: "https://techcentral.co.za/intel-shares-tumble-supply-constraints-cash-burn/287845/" },
        content: [
            { type: "paragraph", text: "Intel's latest quarter beat some estimates, but investors focused on what comes next. The company forecast fourth-quarter revenue of US$15 billion to US$16 billion, below the average analyst estimate cited by Reuters, and warned weak PC demand could persist into the first half of 2027. Shares fell sharply in pre-market trading after the outlook." },
            { type: "heading", text: "Demand is not the only bottleneck" },
            { type: "paragraph", text: "Intel says manufacturing supply shortages and higher memory costs are limiting its ability to meet data-centre chip demand. A deadly explosion at its Israeli plant also affected production; the company estimated a roughly US$600 million revenue impact over two quarters. The incident and broader manufacturing pressure make recovery harder to model than a simple 'AI winner versus loser' story." },
            { type: "paragraph", text: "Intel is spending heavily to expand production, and its contract-manufacturing ambitions remain a long-term bet. Investors will want to see whether new capacity arrives on time and whether customers commit to it. One forecast can move a stock; it cannot settle whether the turnaround is working." },
            { type: "source", text: "TechCentral / Reuters: Intel's comeback hits a wall (October 30, 2026)", url: "https://techcentral.co.za/intel-shares-tumble-supply-constraints-cash-burn/287845/" }
        ]
    },
    {
        id: "google-search-ai-earnings",
        title: "Google's AI Search Bet Is Showing Up in the Earnings Numbers",
        description: "Cloud revenue grew quickly, but ad performance and data-centre spending are making the economics of AI search harder to ignore.",
        category: "business",
        categoryName: "Business",
        date: "2026-10-29",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2025/09/re-google-1500-800-1024x546.jpg",
        imageCredit: { text: "Google, Reuters via TechCentral", url: "https://techcentral.co.za/ai-google-search-growth-cash-burn-alphabet/287766/" },
        content: [
            { type: "paragraph", text: "Alphabet's latest results put a familiar strategic question in sharper focus: can AI add to search revenue before replacing the advertising behaviour that made search so profitable? Reuters reports Google Cloud revenue more than doubled, while advertising fell short of analyst expectations and free cash flow turned negative for a second consecutive quarter." },
            { type: "heading", text: "Cloud growth does not make the bill disappear" },
            { type: "paragraph", text: "Google executives linked slower search-ad growth in part to the use of AI Mode, where the company is still testing how ads fit. At the same time, Alphabet is investing heavily in data centres and its own TPU systems. The results show real cloud demand, but also the cost and uncertainty of building capacity ahead of future AI revenue." },
            { type: "paragraph", text: "The numbers are not a verdict on whether AI search will work. They do show why the next phase is an economic test as much as a model-quality contest: can a conversational search experience keep users, provide useful answers and support sustainable advertising without making every query more expensive to serve?" },
            { type: "source", text: "TechCentral / Reuters: AI is squeezing Google's search growth and its cash (October 29, 2026)", url: "https://techcentral.co.za/ai-google-search-growth-cash-burn-alphabet/287766/" }
        ]
    },
    {
        id: "jse-ai-agent-controls",
        title: "Why the JSE Is Keeping AI Agents on a Short Leash",
        description: "The exchange is testing agents around market data while keeping outputs advisory, reflecting the higher stakes of automated decisions.",
        category: "business",
        categoryName: "Business",
        date: "2026-10-30",
        readTime: "4 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2025/10/stock-market-shares-jse-1500-800-1024x546.jpg",
        imageCredit: { text: "Johannesburg Stock Exchange, TechCentral (illustrative)", url: "https://techcentral.co.za/jse-ai-agents-governance-alicia-greenwood/287872/" },
        content: [
            { type: "paragraph", text: "At a stock exchange, an AI mistake is not just a bad paragraph. It can affect decisions around market data, customer service or systems people rely on to trade. JSE COO Alicia Greenwood says the exchange is experimenting with agents that can interrogate market data, but has limited their role to advisory and informational use while access and audit controls are tested." },
            { type: "heading", text: "Adoption is an easy metric; value is harder" },
            { type: "paragraph", text: "Greenwood argues companies should measure whether AI improves a business outcome rather than count licences or pilots. The article points to a gap in external research between executives who expect agents to act autonomously and organisations that have controls ready. These are figures and examples cited in an opinion article, not an audit of South African companies." },
            { type: "paragraph", text: "For high-stakes systems, give an agent only the permissions it needs, log what it does, keep a person accountable and expand autonomy only after the business case and safeguards are clear. A pilot does not create an obligation to deploy." },
            { type: "source", text: "TechCentral: Why the JSE is keeping its AI agents on a short leash (October 30, 2026)", url: "https://techcentral.co.za/jse-ai-agents-governance-alicia-greenwood/287872/" }
        ]
    },
    {
        id: "samsung-memory-record-profit",
        title: "Samsung's Record Quarter Shows Who Is Collecting the AI Infrastructure Money",
        description: "Memory demand helped drive a record profit forecast, but the same component squeeze is pressuring Samsung's phone business.",
        category: "business",
        categoryName: "Business",
        date: "2026-10-08",
        readTime: "4 min read",
        image: "https://images.pexels.com/photos/2582937/pexels-photo-2582937.jpeg",
        imageCredit: { text: "Semiconductor components, Pexels (illustrative image)", url: "https://www.pexels.com/" },
        content: [
            { type: "paragraph", text: "Samsung's third-quarter guidance was extraordinary: the company estimated operating profit of 107.4 trillion won, nearly nine times the year-earlier figure. The world's largest memory-chip maker benefited from booming demand for DRAM, NAND and high-bandwidth memory used in AI infrastructure." },
            { type: "heading", text: "A strong chip business can still complicate the rest" },
            { type: "paragraph", text: "Memory shortages and higher component costs are pressuring Samsung's mobile and consumer-electronics businesses. That makes the AI boom less like a rising tide that lifts every product and more like a reshuffle: suppliers of scarce components can win, while device makers pay more to build each unit. Forecasts for memory prices had begun to moderate, and analysts also pointed to competition and a possible slowdown in AI spending as risks." },
            { type: "paragraph", text: "Samsung's guidance is a snapshot, not a guarantee record earnings will continue. Watch how much profit comes from memory, whether supply catches up, and how much of the cost increase lands on phone buyers." },
            { type: "source", text: "Samsung Newsroom: Third-quarter 2026 earnings guidance (October 8, 2026)", url: "https://news.samsung.com/global/samsung-electronics-announces-earnings-guidance-for-third-quarter-2026" },
            { type: "source", text: "TechCentral / Reuters: The memory crunch is making Samsung fabulously rich (October 8, 2026)", url: "https://techcentral.co.za/memory-crunch-samsung-record-profit/287052/" }
        ]
    },

    // ============================== SOUTH AFRICA ==============================
    {
        id: "south-africa-national-ai-policy",
        title: "South Africa's AI Policy Has Another Deadline, and the Real Work Comes After",
        description: "Officials aim to finish a draft by November 30 and take it to Cabinet by March 2027; public comment is not yet open.",
        category: "south-africa",
        categoryName: "South Africa",
        date: "2026-10-29",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2025/09/benjamin-rosman-1500-800-1024x546.jpg",
        imageCredit: { text: "Wits University's Benjamin Rosman, TechCentral", url: "https://techcentral.co.za/south-africa-national-ai-policy-deadline-cabinet-march-2027/287817/" },
        content: [
            { type: "paragraph", text: "South Africa's revised national AI policy is being redrafted after the previous version was withdrawn over fictitious sources. Officials now say the drafting team has until November 30 to finish a new draft and discussion document, with Cabinet consideration for public comment expected by March 2027. That is a timetable, not a published policy, and it has shifted from earlier targets." },
            { type: "heading", text: "A policy deadline is only the first checkpoint" },
            { type: "paragraph", text: "TechCentral reports that officials are working on an implementation roadmap alongside the draft. Stated priorities include compute and data sovereignty, and language support in large models. The public will not see the new draft until Cabinet approves it for comment, and officials gave no date for final approval after public feedback." },
            { type: "paragraph", text: "The credibility test is not whether the document uses the right AI vocabulary. It is whether the next version has verifiable references, clear responsibilities, a realistic budget and a way to measure public benefit. After the last draft's source problem, citations are part of the policy infrastructure." },
            { type: "source", text: "TechCentral: South Africa's AI policy team is racing a November 30 deadline (October 29, 2026)", url: "https://techcentral.co.za/south-africa-national-ai-policy-deadline-cabinet-march-2027/287817/" }
        ]
    },
    {
        id: "lumi-compute-access-south-africa",
        title: "A Finnish Supercomputer Could Help South African Researchers, If Access Is Formalised",
        description: "Finland has offered training and a route to Lumi, but a research partnership is still being developed rather than already in place.",
        category: "south-africa",
        categoryName: "South Africa",
        date: "2026-10-29",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2022/08/data-centre-1500-800-1024x546.jpg",
        imageCredit: { text: "Data-centre infrastructure, TechCentral (illustrative)", url: "https://techcentral.co.za/finnish-supercomputer-lumi-south-africa-ai-computing-gap/287806/" },
        content: [
            { type: "paragraph", text: "Finland has offered to help South African researchers access Lumi, one of Europe's most powerful supercomputers, through training, exchanges and possible joint research. The offer emerged from a South Africa-Finland dialogue in Pretoria. Officials told TechCentral there is not yet a formal AI research agreement, so access is a proposal to build cooperation, not a service researchers can simply sign up for today." },
            { type: "heading", text: "Compute matters, but so does the research ecosystem" },
            { type: "paragraph", text: "Lumi's GPU system is far larger than the replacement computer planned for South Africa's Centre for High Performance Computing, according to the report. South African researchers cannot apply for Lumi time independently; the project needs an eligible European principal investigator. Partnerships, grant-writing and research capacity matter as much as the hardware." },
            { type: "paragraph", text: "Access to a large machine could help local teams train models and run experiments they cannot otherwise afford. It will not, on its own, create local compute sovereignty. The durable gains would come from joint projects, people trained to use the infrastructure and a funded plan for the next generation of computing at home." },
            { type: "source", text: "TechCentral: A Finnish supercomputer could help close South Africa's AI computing gap (October 29, 2026)", url: "https://techcentral.co.za/finnish-supercomputer-lumi-south-africa-ai-computing-gap/287806/" }
        ]
    },
    {
        id: "icasa-biometric-sim-proposal",
        title: "Icasa's Proposed SIM Fingerprint Checks Face Questions From Mobile Operators",
        description: "The draft would add biometric verification and a five-number cap, but operators say the rules overlap with existing law and need more work.",
        category: "south-africa",
        categoryName: "South Africa",
        date: "2026-10-30",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2025/10/simcard-sim-card-1500-800-1024x546.jpg",
        imageCredit: { text: "SIM card, TechCentral", url: "https://techcentral.co.za/icasa-fingerprint-sim-plan-telco-resistance-act/287826/" },
        content: [
            { type: "paragraph", text: "Icasa's proposed numbering-plan rules would require mobile operators to check a subscriber's face or fingerprint against Home Affairs records when a SIM is activated, reactivated or swapped. The draft also limits each subscriber to five numbers. South Africa's mobile-industry association says it supports stronger registration in principle but cannot endorse the proposed measures as written." },
            { type: "heading", text: "The implementation questions are substantial" },
            { type: "paragraph", text: "The Association of Comms & Technology raised concerns about costs, technical feasibility, the existing Rica framework and how the five-number limit would affect people and businesses that legitimately use multiple SIMs. Operators say they have their own proposals for verification. These are draft rules, not requirements already in force; interested parties had 30 working days from October 28 to comment." },
            { type: "paragraph", text: "Biometrics can make identity checks more difficult to fake, but they also create sensitive data and access questions. Before any rule takes effect, people need clarity on who holds the records, how matching works, what happens when a check fails and how to challenge an error." },
            { type: "source", text: "TechCentral: Icasa's fingerprint SIM plan runs into major telco resistance (October 30, 2026)", url: "https://techcentral.co.za/icasa-fingerprint-sim-plan-telco-resistance-act/287826/" }
        ]
    },
    {
        id: "polymarket-sa-mayor-markets",
        title: "Prediction Markets Are Betting on South Africa's Mayors. Who Regulates Them?",
        description: "Polymarket lists local-election contracts, but thin trading and unresolved gambling-law questions make its odds easy to overread.",
        category: "south-africa",
        categoryName: "South Africa",
        date: "2026-10-27",
        readTime: "5 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2026/10/polymarket-mayors-1500-1024x681.jpg",
        imageCredit: { text: "Polymarket mayoral markets, TechCentral", url: "https://techcentral.co.za/polymarket-south-africa-unregulated-market-betting-mayors/287688/" },
        content: [
            { type: "paragraph", text: "Polymarket is taking positions on who will lead South Africa's eight metro councils after the November 4 local elections. Its contract prices look like probabilities, but they are market prices shaped by participants, available liquidity and platform settlement rules. They are not polls and do not predict the result with scientific certainty." },
            { type: "heading", text: "Local politics makes the question harder" },
            { type: "paragraph", text: "South Africans do not directly elect mayors; newly formed councils choose them, often after coalition negotiations. TechCentral reports that trading volumes across the metro markets were relatively thin, leaving prices more vulnerable to small trades. The South African Bookmakers' Association has called for prediction markets to be brought under gambling laws, while the legal position for this offshore platform remains unsettled." },
            { type: "paragraph", text: "Ask not only 'who is ahead?' but 'what exactly settles this contract, and how much trading supports the price?' In a thin market, a confident-looking percentage can be fragile. The technology creates a new way to trade political expectations; it does not remove the need for regulation or context." },
            { type: "source", text: "TechCentral: The unregulated online market betting on South Africa's next mayors (October 27, 2026)", url: "https://techcentral.co.za/polymarket-south-africa-unregulated-market-betting-mayors/287688/" }
        ]
    },
    {
        id: "vodacom-ai-and-enterprise-controls",
        title: "South African Companies Are Learning That AI Pilots Need a Business Case",
        description: "The JSE's early agent experiments are advisory-only, a practical example of measuring value while keeping control of consequential actions.",
        category: "south-africa",
        categoryName: "South Africa",
        date: "2026-10-30",
        readTime: "4 min read",
        image: "https://techcentral.co.za/wp-content/uploads/2025/10/stock-market-shares-jse-1500-800-1024x546.jpg",
        imageCredit: { text: "Johannesburg Stock Exchange, TechCentral (illustrative)", url: "https://techcentral.co.za/jse-ai-agents-governance-alicia-greenwood/287872/" },
        content: [
            { type: "paragraph", text: "The JSE is testing whether AI agents can help staff interrogate market data, but the exchange is keeping their outputs advisory and informational for now. COO Alicia Greenwood says the work includes testing identity, access, data-governance and audit controls. That is a more useful picture of AI adoption than a demo that makes an agent look fully autonomous." },
            { type: "heading", text: "Measure outcomes, not the number of pilots" },
            { type: "paragraph", text: "Greenwood argues that AI should compete for investment on the same basis as other projects: define the intended result, measure it and be willing to stop when the economics or legal questions do not add up. The article cites examples shared at a JSE forum, but those company-reported results should not be mistaken for independently audited industry-wide outcomes." },
            { type: "paragraph", text: "For South African firms, build checks before giving an agent access to customer data, market systems or payments: who approves an action, what gets logged, how an error is reversed and who answers for the outcome? Capability is moving quickly. Trust will depend on the controls around it." },
            { type: "source", text: "TechCentral: Why the JSE is keeping its AI agents on a short leash (October 30, 2026)", url: "https://techcentral.co.za/jse-ai-agents-governance-alicia-greenwood/287872/" }
        ]
    }
];

articles.forEach(function (article) {

    const body =
        article.content
            .filter(function (block) {
                return block.type === "paragraph" || block.type === "heading";
            })
            .map(function (block) {
                return block.text;
            })
            .join(" ");

    const wordCount =
        body.trim().split(/\s+/).filter(Boolean).length;

    article.readTime =
        `${Math.max(1, Math.ceil(wordCount / 220))} min read`;

});
