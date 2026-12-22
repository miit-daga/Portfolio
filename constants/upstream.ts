// Fixes of Miit's merged into other people's projects, newest first. Shown under
// the featured projects (components/ui/merged-upstream.tsx); the resumes, the
// GitHub profile, Mission Control's notes and /brief mention the same ones.
export const UPSTREAM = [
    {
        project: "SciPy",
        about: "Python's core library for scientific computing",
        fix: "Eight image processing functions could crash Python on Linux when given an empty footprint. Now they say what's wrong.",
        when: "Merged 22 Dec 2026, planned for 2.1.0",
        pr: 27357,
        href: "https://github.com/scipy/scipy/pull/27357",
    },
    {
        project: "haystack",
        about: "deepset's framework for building with AI",
        fix: "A person reviewing an agent's tool call now sees Japanese, Hindi and other text as written, not as codes.",
        when: "Merged 18 Dec 2026",
        pr: 14311,
        href: "https://github.com/deepset-ai/haystack/pull/14311",
    },
    {
        project: "haystack",
        about: "deepset's framework for building with AI",
        fix: "When one agent calls another, text in any script now arrives readable instead of turned into codes.",
        when: "Merged 17 Dec 2026",
        pr: 14279,
        href: "https://github.com/deepset-ai/haystack/pull/14279",
    },
] as const;
