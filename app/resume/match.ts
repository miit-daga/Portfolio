import type { Reading } from "./reading";

// The MATCH disk's working (disks.tsx): a job description on one side, the
// resume on the other, and the skills both name. It matches words, by a list of
// skills and the ways they're written, and claims no more than that; what the
// job asks for and the resume doesn't name is listed too. All in the browser.

// name, and other ways it's written (as patterns; the name itself is one too,
// but where it says "only": React is not React Native, and "go" is a word)
const SKILLS: [string, string?, "only"?][] = [
    ["JavaScript", "java ?script|(?<!\\.)\\bjs\\b|es6"], ["TypeScript", "\\bts\\b"], ["Python"], ["Java", "\\bjava\\b(?! ?script)", "only"], ["C++", "c\\+\\+"], ["C#", "c#|c sharp"], ["C", "(?<![Ss]eries )\\bC\\b(?![+#'’])", "only"], ["Go", "\\bGolang\\b|\\bGo\\b(?=[,/;)]| (?:or|and|developer|engineer|services?|code|experience)\\b)", "only"], ["Rust"], ["Ruby"], ["PHP"], ["Kotlin"], ["Swift", "Swift|SWIFT", "only"], ["Scala"], ["SQL"], ["HTML", "html ?5?"], ["CSS", "css ?3?"], ["Bash", "shell script(?:s|ing)?"],
    ["React", "react(?:\\.?js)?\\b(?! native)", "only"], ["React Native"], ["Next.js", "next\\.?js"], ["Vue", "vue(?:\\.?js)?"], ["Angular"], ["Svelte"], ["Redux"], ["Tailwind CSS", "tailwind(?: ?css)?"], ["Bootstrap"], ["Chakra UI"], ["GraphQL"],
    ["Node.js", "node(?:\\.?js)?"], ["Express", "Express(?:\\.?[Jj][Ss])?|EXPRESS|express\\.?js", "only"], ["NestJS", "nest\\.?js"], ["FastAPI", "fast ?api"], ["Django"], ["Flask"], ["Spring Boot", "Spring(?: ?[Bb]oot)?(?! 20\\d\\d)|SPRING ?BOOT|spring ?boot", "only"], ["Ruby on Rails", "rails"], [".NET", "(?:asp)?\\.net\\b"], ["APIs", "(?:rest(?:ful)?[ -]?)?apis?"], ["gRPC"], ["WebSockets", "web ?sockets?"], ["Microservices", "micro-?services?"],
    ["PostgreSQL", "postgres(?:ql)?|psql"], ["MySQL"], ["SQLite"], ["MongoDB", "mongo(?: ?db)?"], ["Redis"], ["DynamoDB", "dynamo ?db"], ["BigQuery", "big ?query"], ["Firebase", "firestore"], ["Elasticsearch", "elastic ?search"], ["Snowflake"], ["Cassandra"], ["Prisma"], ["Drizzle"], ["Databases", "databases?"],
    ["AWS", "amazon web services"], ["EC2"], ["AWS Lambda", "lambda"], ["S3"], ["Amazon Bedrock", "bedrock"], ["GCP", "google cloud"], ["Azure"], ["Docker"], ["Kubernetes", "k8s"], ["Terraform"], ["Nginx"], ["Vercel"], ["Netlify"], ["Linux"], ["CI/CD", "ci ?/ ?cd|continuous integration"], ["GitHub Actions"], ["Jenkins"], ["Serverless"], ["Monitoring", "observability"], ["Kafka"], ["RabbitMQ"], ["Airflow"], ["Spark", "Spark|SPARK", "only"],
    ["Git", "\\bgit\\b"], ["GitHub"], ["npm"], ["Postman"], ["Playwright"], ["Jest"], ["Vitest"], ["Cypress"], ["Testing", "unit tests?|integration tests?|automated test(?:s|ing)|test[- ]driven"], ["OAuth", "oauth ?2?(?:\\.0)?"], ["Figma"], ["Jira"], ["Agile", "scrum"],
    ["Machine learning", "machine[- ]learning|\\bml\\b"], ["Deep learning", "deep[- ]learning"], ["AI", "\\bai\\b|artificial intelligence"], ["LLMs", "llms?|large language models?"], ["AI agents", "ai agents?|agentic"], ["RAG", "\\brag\\b|retrieval[- ]augmented"], ["LangChain"], ["PyTorch"], ["TensorFlow"], ["scikit-learn", "scikit[- ]learn|sklearn"], ["Pandas"], ["NumPy"], ["SciPy"], ["NLP", "natural language processing"], ["Computer vision"], ["Image processing"], ["Data pipelines", "data pipelines?|(?<!(?:CI/CD|CI|build|deployment) )pipelines?|etl"],
    ["Full stack", "full[- ]?stack"], ["Backend", "back[- ]?end"], ["Frontend", "front[- ]?end"], ["Architecture", "architectur(?:e|al)"], ["System design"], ["Code review", "code reviews?|review(?:ing)? code|peer reviews?"], ["Leading a team", "lead(?:ing)? (?:a |the |small )?(?:team|engineers|developers)|team lead(?:er)?|tech(?:nical)? lead(?:er)?|team leadership"], ["Mentoring", "mentor(?:s|ing|ship)?"], ["Real-time systems", "real[- ]time"], ["Performance"], ["Scheduling", "schedulers?|cron"], ["Production support", "production issues|debug(?:ging)? production|on[- ]call"], ["Remote work", "\\bremote(?:ly)?\\b"], ["Research", "publications?"], ["Open source", "open[- ]source"], ["Product specs", "\\bspecs?\\b|specifications?"],
];

type Skill = { name: string; pattern: string };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// (these are ordinary words or letters too, so they count only as written; the rest in any case)
const AS_WRITTEN = new Set(["C", "Go", "Swift", "Express", "Spring Boot", "Spark"]);
const strict = (s: { name: string }) => AS_WRITTEN.has(s.name);
const patternFor = (name: string, more?: string, only?: "only") => {
    if (!more) return esc(name);
    return only ? `(?:${more})` : `(?:${more}|${esc(name)})`;
};
const ALL: Skill[] = SKILLS.map(([name, more, only]) => ({ name, pattern: patternFor(name, more, only) }));
const whole = (s: Skill) => new RegExp(`(?<![A-Za-z0-9])${s.pattern}(?![A-Za-z0-9])`, strict(s) ? "" : "i");

export const SKILL_COUNT = ALL.length;

export type Found = { name: string; where: string[] };
export type Match = { both: Found[]; missing: string[]; mark: RegExp | null };

type Place = { text: string; at: string };
/** The resume's words, each with where they are: the entry they're under, or the section. */
function placesOf(resume: Reading): Place[] {
    let section = "";
    let entry = "";
    return resume.blocks.map((b) => {
        if (b.kind === "heading") {
            section = b.text[0] + b.text.slice(1).toLowerCase();
            entry = "";
            return { text: b.text, at: "a section of its own" };
        }
        // (a link's label, "[GitHub]", claims nothing)
        const words = b.runs.map((r) => (r.url ? "" : r.text)).join("");
        if (b.kind === "pair") return { text: `${b.label}: ${words}`, at: section };
        // ("Quick Seed - Database-agnostic seeding CLI." is Quick Seed)
        if (b.kind === "entry" && b.first) entry = words.split(/ [-—] | \(/)[0].trim();
        return { text: words, at: entry || section };
    });
}

/** One pattern for all of them, to mark them with: it minds capitals only for those that need it. */
function markFor(skills: Skill[]): RegExp | null {
    if (!skills.length) return null;
    const anyCase = (p: string) => p.replace(/\\.|[a-z]/gi, (c) => (c.length === 1 ? `[${c.toLowerCase()}${c.toUpperCase()}]` : c));
    const parts = skills.map((s) => (strict(s) ? s.pattern : anyCase(s.pattern)));
    return new RegExp(`(?<![A-Za-z0-9])(?:${parts.join("|")})(?![A-Za-z0-9])`, "g");
}

/** Which skills a job description names, and which of them the resume does too, with where. */
export function matchJob(job: string, resume: Reading): Match {
    const places = placesOf(resume);
    const asked = ALL.filter((s) => whole(s).test(job)).map((skill) => {
        const at = places.filter((p) => whole(skill).test(p.text)).map((p) => p.at);
        return { skill, where: [...new Set(at)] };
    });
    const named = asked.filter((a) => a.where.length);
    return {
        both: named.map((a) => ({ name: a.skill.name, where: a.where })).sort((a, b) => b.where.length - a.where.length),
        missing: asked.filter((a) => !a.where.length).map((a) => a.skill.name),
        mark: markFor(named.map((a) => a.skill)),
    };
}

export const SAMPLE_JOB = `Backend Engineer

We're looking for an engineer to build and run the services behind our product.

- Strong Node.js and TypeScript, or Python with FastAPI
- PostgreSQL and Redis in production
- REST APIs, OAuth and good system design
- AWS (EC2, Lambda), Docker and CI/CD
- Comfortable debugging production issues and reviewing code
- Bonus: Kubernetes, LLMs, open source work`;
