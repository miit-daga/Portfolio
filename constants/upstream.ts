// What Miit has had merged into other people's projects, newest first, and the projects by how
// much each matters. Told under the featured projects as the bugs themselves
// (components/ui/merged-upstream.tsx): a new project needs a line in both lists here, a scene
// in ui/upstream/scenes.tsx and how it plays in acts.ts. The resumes and /brief (the first
// five), the GitHub profile, /bugs, the terminal's `projects` and `git show`
// (public/upstream-diffs.json: its diff), and Mission Control's notes mention them too.
export type Merge = { project: string; pr: number; href: string; /** Where it can be tried, on /bugs. */ tryAt: string };

export const UPSTREAM_PROJECTS: { name: string; about: string }[] = [
    { name: "typescript-eslint", about: "the standard linter for TypeScript" },
    { name: "Mongoose", about: "the MongoDB library for Node.js" },
    { name: "NestJS", about: "the Node.js framework for server-side apps" },
    { name: "SciPy", about: "Python's core library for scientific computing" },
    { name: "haystack", about: "deepset's framework for building with AI" },
    { name: "mingo", about: "MongoDB queries for plain JavaScript objects" },
];

export const UPSTREAM: Merge[] = [
    { project: "mingo", pr: 669, tryAt: "mingo", href: "https://github.com/kofrasa/mingo/pull/669" },
    { project: "NestJS", pr: 19103, tryAt: "nestjs-console", href: "https://github.com/nestjs/nest/pull/19103" },
    { project: "Mongoose", pr: 16973, tryAt: "mongoose", href: "https://github.com/Automattic/mongoose/pull/16973" },
    { project: "typescript-eslint", pr: 13419, tryAt: "typescript-eslint", href: "https://github.com/typescript-eslint/typescript-eslint/pull/13419" },
    { project: "NestJS", pr: 19014, tryAt: "nestjs", href: "https://github.com/nestjs/nest/pull/19014" },
    { project: "SciPy", pr: 27357, tryAt: "scipy", href: "https://github.com/scipy/scipy/pull/27357" },
    { project: "haystack", pr: 14311, tryAt: "haystack", href: "https://github.com/deepset-ai/haystack/pull/14311" },
    { project: "haystack", pr: 14279, tryAt: "haystack", href: "https://github.com/deepset-ai/haystack/pull/14279" },
];
