// Fixes and features of Miit's merged into other people's projects, newest first. Drawn as a
// Git graph under the featured projects, and told as a film (components/ui/merged-upstream.tsx): a
// new one needs only its entry here. The resumes and /brief (the first five), the GitHub profile, the
// terminal's `projects` and `git show` (public/upstream-diffs.json: its diff),
// and Mission Control's notes mention them too.
export type Merge = {
    project: string;
    pr: number;
    href: string;
    /** The day it was merged: for the order here, not shown. */
    on: string;
    fix: string;
    /** What came out before and after, as in the pull request's own tests. */
    before: string;
    after: string;
    /** The code that gives them, where it's the same for both: shown over each, line by line. */
    code?: string[];
    /** A word on the two, where they need it. */
    note?: string;
    /** Where it can be tried, on /bugs. */
    tryAt?: string;
};

// The projects, as their lines are drawn, top to bottom: by how much each matters, as on the
// resumes, /bugs, /brief and in the terminal
export const UPSTREAM_PROJECTS: { name: string; about: string; next?: string }[] = [
    { name: "typescript-eslint", about: "the standard linter for TypeScript" },
    { name: "Mongoose", about: "the MongoDB library for Node.js", next: "9.14.0" },
    { name: "NestJS", about: "the Node.js framework for server-side apps" },
    { name: "SciPy", about: "Python's core library for scientific computing", next: "2.1.0" },
    { name: "haystack", about: "deepset's framework for building with AI" },
    { name: "mingo", about: "MongoDB queries for plain JavaScript objects" },
];

export const UPSTREAM: Merge[] = [
    {
        project: "mingo",
        pr: 669,
        tryAt: "mingo",
        href: "https://github.com/kofrasa/mingo/pull/669",
        on: "30 Dec 2026",
        fix: "One missing value was enough to lose the maximum.",
        code: ["{ $max: ['$price', '$missing'] }  // price: 3"],
        before: "null",
        after: "3",
        note: "Now the same as MongoDB, as are two kinds of standard deviation. Not in a release yet.",
    },
    {
        project: "NestJS",
        pr: 19103,
        tryAt: "nestjs-console",
        href: "https://github.com/nestjs/nest/pull/19103",
        on: "29 Dec 2026",
        fix: "Asking for logs through the console did nothing once log levels were chosen too.",
        code: ["NestFactory.create(App, {", "logger: ['log', 'error'], forceConsole: true })"],
        before: "// logs skip the console",
        after: "// logs go through console.log and console.error",
        note: "Test tools read logs from the console, so they missed these. Out in 12.8.0.",
    },
    {
        project: "Mongoose",
        pr: 16973,
        tryAt: "mongoose",
        href: "https://github.com/Automattic/mongoose/pull/16973",
        on: "29 Dec 2026",
        fix: "Setting a number and then incrementing it before saving stored the wrong total.",
        code: ["doc.n = 3  // the database has 10", "doc.$inc('n', 2); await doc.save()"],
        before: "// the document says 5, the database 12",
        after: "// both say 5",
        note: "There was no error to notice it by. Planned for Mongoose 9.14.0.",
    },
    {
        project: "typescript-eslint",
        pr: 13419,
        tryAt: "typescript-eslint",
        href: "https://github.com/typescript-eslint/typescript-eslint/pull/13419",
        on: "28 Dec 2026",
        fix: "The linter now points out fallbacks that can never change anything.",
        code: ["name ?? undefined  // name: string | undefined"],
        before: "// no warning",
        after: "Unnecessary `?? undefined`, the left-hand side is already `undefined` whenever the right-hand side would be used.",
        note: "It stays quiet where a fallback does matter, like `count || 0`, which also catches NaN. Out in 8.78.0.",
    },
    {
        project: "NestJS",
        pr: 19014,
        tryAt: "nestjs",
        href: "https://github.com/nestjs/nest/pull/19014",
        on: "23 Dec 2026",
        fix: "Once an app's logging was switched off, asking for errors again did nothing.",
        code: ["NestFactory.create(App, { logger: false })", "app.useLogger(['error'])"],
        before: "// errors stay hidden",
        after: "// errors show again",
        note: "The bug dated back to 2019. Out in 12.8.0.",
    },
    {
        project: "SciPy",
        pr: 27357,
        tryAt: "scipy",
        href: "https://github.com/scipy/scipy/pull/27357",
        on: "22 Dec 2026",
        fix: "Eight image processing functions could crash Python when given an empty footprint.",
        code: ["grey_erosion(img, footprint=empty, structure=s)"],
        before: "Segmentation fault",
        after: "ValueError: All-zero footprint is not supported.",
        note: "The crash was on Linux. On a Mac, the picture quietly came back unchanged. Planned for SciPy 2.1.0.",
    },
    {
        project: "haystack",
        pr: 14311,
        tryAt: "haystack",
        href: "https://github.com/deepset-ai/haystack/pull/14311",
        on: "18 Dec 2026",
        fix: "Editing an AI agent's request showed Japanese or Hindi lists as escape codes.",
        before: "Modify 'cities' (current: [\"\\u6771\\u4eac\", \"\\u0926\\u093f\\u0932\\u094d\\u0932\\u0940\"]):",
        after: "Modify 'cities' (current: [\"東京\", \"दिल्ली\"]):",
        note: "The two cities are Tokyo and Delhi.",
    },
    {
        project: "haystack",
        pr: 14279,
        tryAt: "haystack",
        href: "https://github.com/deepset-ai/haystack/pull/14279",
        on: "17 Dec 2026",
        fix: "When one AI agent called another, text in scripts like Japanese could come back as escape codes.",
        before: "{\"city\": \"\\u6771\\u4eac\"}",
        after: "{\"city\": \"東京\"}",
        note: "The city is Tokyo.",
    },
];
