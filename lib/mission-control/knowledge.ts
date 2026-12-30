// What Mission Control (app/api/mission-control) knows: the site's own
// content, condensed, and nothing else. It answers only from this, so when the
// site changes (a new job, paper or project), this changes with it. Each part
// is tagged with the section it comes from, so an answer can offer to fly the
// visitor there, and the no-AI fallback can search it.
//
// Sources: constants/index.ts (about), components/WorkExp.tsx, Education.tsx,
// SkillsAndAchievements.tsx, Publications.tsx, Contact.tsx, and the curated
// repos in constants/projects.ts (their descriptions are GitHub's), and the
// pages app/quick-seed and app/brief.

export type SectionId = "about-me" | "workex" | "education" | "skills-achievements" | "projects" | "publications" | "contact" | "arcade" | "quick-seed" | "brief";

/** Where each section is, and what it's called, for the answer's buttons. */
export const PLACES: Record<SectionId, { label: string; href: string }> = {
    "about-me": { label: "About", href: "#about-me" },
    workex: { label: "Work Experience", href: "#workex" },
    education: { label: "Education", href: "#education" },
    "skills-achievements": { label: "Skills & Achievements", href: "#skills-achievements" },
    projects: { label: "Projects", href: "#projects" },
    publications: { label: "Publications & Patents", href: "#publications" },
    contact: { label: "Contact", href: "#contact" },
    arcade: { label: "Crew Arcade", href: "/arcade" },
    "quick-seed": { label: "Try Quick Seed", href: "/quick-seed" },
    brief: { label: "One-page version", href: "/brief" },
};

// (`keys`: words people might use for it, for the no-AI search)
// ("site": about the site itself, with nowhere to fly to)
export const FACTS: { section: SectionId | "site"; text: string; keys?: string }[] = [
    {
        section: "about-me",
        text: "Miit Daga is a software development engineer, full-time since June 2026 (remote), who loves backend development (FastAPI, NodeJS, ExpressJS, PostgreSQL, Nginx). B.Tech in Information Technology from VIT Vellore, CGPA 9.22. Into AI and ML on the side, exploring deep learning lately; happiest turning ideas into systems people use. Speaks English, Hindi, Gujarati and Bengali. Learns fast and works best alongside a team. Based in Kolkata, India. At a glance: 13 Scopus-indexed publications, 1 published patent, 2 hackathon wins, CGPA 9.22.",
        keys: "who summary overview introduction background languages speak location based kolkata india",
    },
    {
        section: "workex",
        text: "Software Development Engineer and team lead at Talendy Holdings (via Tech Japan Lab), remote, June 2026 to present. Leads a team on multiple client projects: owns the architecture and technical decisions, writes design notes before larger features, reviews the team's code, and plans delivery with the project manager. Also builds and ships full-stack features across internal products and client projects, from specification and design through to production deployment, resolves production issues, and steadily improves performance and stability.",
        keys: "current job role now present employer full time sde team lead tech lead leadership",
    },
    {
        section: "workex",
        text: "Full Stack Engineering Intern at Akatsuki AI Technologies, remote, Oct 2025 to May 2026. Internally selected for the CAIO Technical Unit: supported technical research, system design and project-level planning under the CAIO's supervision. Led a team and coordinated development alongside senior engineers; drove end-to-end feature development and aligned technical decisions across internal initiatives. Also improved system reliability, contributed to architecture discussions, ran technical investigations, documented engineering processes and supported internal project management.",
        keys: "internship intern lead leadership team caio research",
    },
    {
        section: "workex",
        text: "Project Intern at Tata Power, Mumbai, May 2025 to July 2025. Modernized operational data systems for three plants (Maithon, PPGCL, Jojobera) with AWS and PostgreSQL: replaced manual CSV logging with a cloud PostgreSQL database orchestrated by AWS Step Functions and cron jobs. Cut a core pipeline from 6 minutes to under 30 seconds and dashboard responses from about 35 seconds to under 5 (caching, endpoint optimization, pushing aggregation into the database after finding missing indexes). Fixed a UTC to IST conversion bug and incorrect API usage that had caused discrepancies across 80+ units. Built real-time mill runtime tracking with an isolated scheduler thread, restructured legacy services into a modular asynchronous design (40% less response lag), integrated a time-series forecasting model for anomaly detection, and built diagnostic APIs for LRSB health tracking (caution flags, inactivity reports) for predictive maintenance.",
        keys: "internship intern aws postgresql performance optimization pipeline database cloud data",
    },
    {
        section: "workex",
        text: "Full Stack Developer Intern at TechWire Studio, remote, March 2025 to June 2025. Led the backend for Xceed Electronics' business management platform: real-time inventory tracking, order enquiries, role-based admin, the Waldom API for extended products, deployed on AWS, handling 1,000+ inventory and order actions a month; cut backend latency by over 40%. Led the backend of a headless inventory and ordering SaaS: transactional ordering across product variants, dual-role auth with Firebase JWT, AWS S3 uploads including asynchronous bulk ZIP image processing with CSV reports.",
        keys: "internship intern backend aws s3 firebase saas inventory api latency cloud",
    },
    {
        section: "workex",
        text: "SDE Intern at Seculinx, Vellore, Sep 2024 to Jan 2025. Built the website and backend API for a smart home automation startup: an SEO-optimized site, scalable responsive UI components and real-time product features; improved load times by 35%.",
        keys: "internship intern frontend website seo smart home",
    },
    {
        section: "education",
        text: "Vellore Institute of Technology (VIT Vellore), B.Tech in Information Technology, 2022 to 2026, CGPA 9.22 out of 10. Focus: backend engineering, DBMS, cloud computing, AI/ML. While studying: 11 research papers written (some came out after graduating; 13 in all now), 1 published patent, 2 hackathon wins, 4 internships. Before that: Swami Vivekananda Vidyamandir, CBSE Class XII, 92% (2020 to 2022, first serious Python work); St. Helen's School, ICSE Class X, 91.6% (2008 to 2020, Java and object-oriented foundations).",
        keys: "education university college degree btech school cgpa gpa grades marks vit",
    },
    {
        section: "skills-achievements",
        text: "Languages: JavaScript, TypeScript, Java, Python, C, C++, HTML, CSS, SQL. Libraries and frameworks: NodeJS, ExpressJS, FastAPI, ReactJS, NextJS, Bootstrap, Chakra UI. Databases: MongoDB, MySQL, PostgreSQL, Redis, Firebase, BigQuery. Tools and platforms: Git, Postman, Playwright, AWS, GCP, Nginx, VS Code, Render, Vercel, Netlify.",
        keys: "skills stack tech technologies tools languages frameworks databases cloud platforms aws gcp",
    },
    {
        section: "skills-achievements",
        text: "Hackathons: 2nd place at the Synapse Hackathon (Yantra-2025), building the backend for a tool that automates the MoCA cognitive test for at-home dementia assessment. 2nd place at the Hackovation Hackathon (GraVITas-2024), building the backend for a high-volume emergency system that prioritizes calls by severity and dispatches the nearest response teams. Certification: AWS Certified Cloud Practitioner (CLF-C02).",
        keys: "hackathon hackathons competition award prize win wins winner aws cloud practitioner certificate certification certified",
    },
    {
        section: "projects",
        text: "Featured open-source projects: quick-seed (npm), a database-agnostic seeding tool for realistic development data, TypeScript. flowsquire (npm), organizes local files with WHEN to DO workflows, zero cloud dependency, priority-based rule matching, templates and a CLI, TypeScript. env-guard (npm), validates, parses and type-checks Node.js environment variables with a schema, zero-dependency, TypeScript-native, with a CLI. DriftGuard-ETC, adaptive ML network traffic classification that handles concept drift by watching shifts in predicted class centroids and retraining an XGBoost model, evaluated on CIC-IDS2017. FitAI-backend, a cloud and AI wellness platform analyzing wearable health data with AWS services and Amazon Bedrock. DisMan, a high-volume emergency call system that prioritizes by severity and dispatches the nearest response teams.",
        keys: "projects built build open source npm packages github portfolio work",
    },
    {
        section: "projects",
        text: "Open source contributions merged into other projects: typescript-eslint, the standard linter for TypeScript (pull request 13419, released in 8.78.0), a new check in its no-unnecessary-condition rule that points out fallbacks which can never change anything, like `value ?? undefined` or `flag || false`, for ??, || and &&, and suggests removing them, while staying quiet where one does matter, like `count || 0`, which also catches NaN; Mongoose, the MongoDB library for Node.js (pull request 16973, planned for Mongoose 9.14.0), where setting a number and then calling $inc() on it before saving stored the wrong total with no error, because only the increment was sent; Django REST framework, the standard toolkit for web APIs in Django with about 30,000 GitHub stars (pull request 10179, planned for version 3.19), where paging back from a last page that wasn't full could silently skip items, so a list of 30 showed only 25; two in NestJS, the Node.js framework for server-side apps with about 77,000 GitHub stars: an app started with logging off couldn't turn it back on by log level, so even errors stayed hidden, a bug there since log levels were added in 2019 (pull request 19014), and the forceConsole option was ignored when a list of log levels was given, so logs skipped the console and tools that capture it, like test runners, missed them (pull request 19103), both released in NestJS 12.8.0; SciPy (pull request 27357, planned for SciPy 2.1.0), where eight image processing functions could crash Python on Linux when given an empty footprint and now raise a clear error; two in haystack, deepset's framework for building AI applications (pull requests 14279 and 14311), which keep Japanese, Hindi and other non-English text readable when one agent calls another and when a person edits an agent's tool call before it runs; and mingo, which runs MongoDB queries on plain JavaScript objects (pull request 669, not in a release yet), where one missing value made $max return null instead of the highest, and two standard deviations now also answer as MongoDB does. Each came with new tests.",
        keys: "open source contributions contributor contributed merged upstream pull request pr mongoose mongodb django rest framework drf python pagination typescript-eslint typescript eslint linter lint rule scipy nestjs nest node logger logging haystack deepset mingo fix",
    },
    {
        section: "projects",
        text: "Also on GitHub: LinkSage (URL shortener with custom links), QRify (Node.js and Express API for QR codes for text and Wi-Fi credentials, custom colours), TaskFlow (Next.js task manager with auth, a Kanban board and AWS SNS deadline notifications). GitHub: github.com/miit-daga.",
        keys: "projects github side apps",
    },
    {
        section: "quick-seed",
        text: "Quick Seed can be tried in the browser at /quick-seed, with nothing to install: edit a schema, press Seed, and its tables fill with realistic rows, every reference between tables a link to its row. It runs the published npm package on a real SQLite database in the visitor's own tab; nothing typed there leaves it, and the finished database can be downloaded. The page is limited to 2,000 rows; the package itself is not. To use it in a project: npm i -D @miit-daga/quick-seed, with PostgreSQL, MySQL, SQLite, Prisma or Drizzle.",
        keys: "quick-seed quick seed playground try demo browser seeding database sqlite schema fake sample test data",
    },
    {
        section: "publications",
        text: "Research: 13 Scopus-indexed papers (more under review), a book chapter and a published patent; full record on ORCID (orcid.org/0009-0005-4629-458X), linked in the Publications section. Highlights: Reusability of Public Run-to-Failure Datasets for Reliability Prognostics (Results in Engineering, Elsevier, the newest), an audit of the public datasets that remaining-life models are trained on, scoring the released files without fitting a model; a polymer filter's released lifetime equals its row count in 55 of 60 runs, channels that pass its clock screen improve on an age-based prediction of a turbofan's remaining life with a skill of 0.379, and it found five places where a release disagrees with its own documentation. VeriX-Anon (Array, Elsevier), a framework that lets a data owner verify outsourced anonymisation with a cryptographic fingerprint, planted decoy records and an AI check on the data's shape; it caught 27 of 28 cheating attempts with no false alarms, checking in under a second even at a million rows. HemoCline (Machine Learning with Applications, Elsevier): blood cell maturation staging, where the most mature stage outnumbers the earliest 167 to 1; it shows why ordinal models get stuck on the rare in-between stages (their probability is capped by the gap between thresholds, P_max(g) = 2σ(g/2) − 1), and a 532K-parameter network reaches 98.79% accuracy on Barcelona PBC and 93.36% on KU-Optofil, matching MobileNetV3-Small with 2.9 times fewer parameters. Also published: DisagreementNet (IEEE Access), a 227,557-parameter network for retinal OCT scans, evaluated with patient-grouped cross-validation because an image-level split leaves 79.3% of test images sharing a patient with training; it reaches 0.888 accuracy, above published ResNet50 and VGG16 results at 110 and 610 times fewer parameters, and reports honestly that its distillation method did not help. Earlier: AquaSelect (Array, Elsevier), underwater species classification that learns when to abstain.",
        keys: "research papers publications published journal prognostics run-to-failure remaining useful life reliability bearings turbofan dataset audit anonymization anonymisation underwater blood cell hemocline retina oct disagreementnet ieee scopus orcid",
    },
    {
        section: "publications",
        text: "Patent: co-inventor, AI Powered Smart Disease Detection, an Indian patent filed in September 2025 and now published. It detects disease in the leaves of five crops (coconut, rubber, black gram, turmeric, eggplant) from an ordinary photo with 99.3% accuracy in under 2.5 seconds, without specialised hardware.",
        keys: "patent invention inventor crop leaf disease detection agriculture",
    },
    {
        section: "contact",
        text: "Contact: email miitcodes27@gmail.com; GitHub github.com/miit-daga; LinkedIn linkedin.com/in/miit-daga; the resume is at /resume on this site. The Let's Connect section has a message form, the email and phone, and a guestbook. Miit is open to questions about his research, project ideas and conversations about code.",
        keys: "contact email reach hire hiring message phone linkedin resume cv get in touch",
    },
    {
        section: "brief",
        text: "In a hurry: the one-page version at /brief has Miit's role, main numbers, three projects, experience, education, resume and email on one plain page, without the planets. It's the page to read or pass on when time is short, for example for recruiters.",
        keys: "hurry short version one page summary brief recruiter quick overview share",
    },
    {
        section: "publications",
        text: "Four of the highlighted papers have something to try on their cards: Spot the clock (run-to-failure datasets), Try to cheat it (VeriX-Anon), Move the gap (HemoCline) and Race the scan (DisagreementNet).",
        keys: "interactive playable try paper demo",
    },
    {
        section: "site",
        text: "Low power mode: the site sometimes glitches and turns black and white, on purpose. It happens between midnight and 5am on the visitor's own clock (once a night), after a real strong solar flare (class M or X, from NOAA's data, within six hours), or when the visitor's internet connection drops. Pressing the Sun five times quickly sets off a simulated flare, and the command menu (Cmd or Ctrl + K) has Low power mode too. It never ends by itself: the page stays black and white until the visitor presses the button Bring back the colour, at the top right, or picks Low power mode in the command menu again.",
        keys: "low power mode black white grey gray grayscale greyscale colour color glitch night shift solar flare sun broken",
    },
    {
        section: "arcade",
        text: "The site also has a Crew Arcade (/arcade) of space games Miit built with three.js: Gravity Assist, Asteroid Run (with Free flight) and Stack the Station, with daily challenges and leaderboards, plus a terminal page, hidden easter eggs, a time machine (/time-machine) showing every version of the site since its first launch in March 2025, a live status page (/status) for the site's systems, and an India in space page (/isro) with every active Indian satellite live on a globe and ISRO's Chandrayaan-3, Mangalyaan and Aditya-L1 journeys replayed to scale, an engineering log (/log) of write-ups on how it's built: scores replayed on the server so they can't be faked, Mission Control's chain of free AI models, deploying the old versions, and predicting ISS passes.",
        keys: "games arcade game play fun easter eggs terminal",
    },
];

/** The notes the model answers from, each line tagged with its section. */
export const KNOWLEDGE = FACTS.map((f) => `[${f.section}] ${f.text}`).join("\n");
