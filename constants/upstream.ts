// What Miit has had merged into other people's projects, newest first, and the projects by how
// much each matters. Under the featured projects each is a sentence, with what came out before
// struck out for what does now (components/ui/merged-upstream.tsx); a new one needs its
// entry here, its diff in public/upstream-diffs.json, and the lists written out in
// public/terminal.html (its `projects`, and the names `git show` takes). The resumes and /brief (the first few), the GitHub profile, /bugs, the
// terminal's `projects` and `git show` (public/upstream-diffs.json: its diff), and Mission
// Control's notes mention them too.
export type Merge = {
    project: string;
    pr: number;
    href: string;
    /** Where it can be tried, on /bugs. */
    tryAt: string;
    /** What's going on, up to what came out of it; what that was, and what it is now. */
    says: string;
    before: string;
    after: string;
    /** The heart of the change, as it was merged: which file, and the lines gone (-) and new (+). */
    file: string;
    change: string[];
};

export const UPSTREAM_PROJECTS: { name: string; about: string }[] = [
    { name: "typescript-eslint", about: "the standard linter for TypeScript" },
    { name: "Mongoose", about: "the MongoDB library for Node.js" },
    { name: "Django REST framework", about: "the standard toolkit for web APIs in Django" },
    { name: "NestJS", about: "the Node.js framework for server-side apps" },
    { name: "SciPy", about: "Python's core library for scientific computing" },
    { name: "haystack", about: "deepset's framework for building with AI" },
    { name: "mingo", about: "MongoDB queries for plain JavaScript objects" },
];

export const UPSTREAM: Merge[] = [
    {
        project: "Django REST framework", pr: 10179, tryAt: "django-rest-framework", href: "https://github.com/encode/django-rest-framework/pull/10179",
        says: "A list of 30. Paging back from the end shows", before: "25", after: "all 30",
        file: "rest_framework/pagination.py",
        change: ["-                offset = self.page_size", "+                # Our cursor will have an offset equal to the number of items", "+                # on this page, which may be fewer than the page size, but no", "+                # position to filter against yet.", "+                offset = len(self.page)"],
    },
    {
        project: "mingo", pr: 669, tryAt: "mingo", href: "https://github.com/kofrasa/mingo/pull/669",
        says: "Three shops, one without a price. The highest is", before: "null", after: "₹1,799",
        file: "src/operators/accumulator/max.ts",
        change: ["-  const items = $push(coll, expr, options).slice().sort(compare);", "+  const items = $push(coll, expr, options)", "+    .filter(o => !isNil(o))", "+    .sort(compare);"],
    },
    {
        project: "NestJS", pr: 19103, tryAt: "nestjs-console", href: "https://github.com/nestjs/nest/pull/19103",
        says: "A test listens for the error. It hears", before: "nothing", after: "it",
        file: "packages/core/nest-factory.ts",
        change: ["+    if (forceConsole && Array.isArray(logger)) {", "+      // Log levels are set on the current logger, so replace it first", "+      // with one that writes through the console", "+      Logger.overrideLogger(new ConsoleLogger({ forceConsole: true }));", "+    }"],
    },
    {
        project: "Mongoose", pr: 16973, tryAt: "mongoose", href: "https://github.com/Automattic/mongoose/pull/16973",
        says: "You count 3, add 2 and save. The database says", before: "12", after: "5",
        file: "lib/document.js",
        change: ["-    this.$__.primitiveAtomics[path] = { $inc: valToInc };", "+    // If `path` was set since the last `save()`, keep sending it as a `$set`", "+    if (previousInc != null || !this.isDirectModified(path)) {", "+      this.$__.primitiveAtomics[path] = { $inc: valToInc };", "+    }"],
    },
    {
        project: "typescript-eslint", pr: 13419, tryAt: "typescript-eslint", href: "https://github.com/typescript-eslint/typescript-eslint/pull/13419",
        says: "Some code does nothing at all. The linter says", before: "nothing", after: "so",
        file: "packages/eslint-plugin/src/rules/require-await.ts",
        change: ["-        isGen: node.generator || false,", "+        isGen: node.generator,"],
    },
    {
        project: "NestJS", pr: 19014, tryAt: "nestjs", href: "https://github.com/nestjs/nest/pull/19014",
        says: "Payments fail. The log tells you", before: "nothing", after: "why",
        file: "packages/common/services/logger.service.ts",
        change: ["-      return this.staticInstanceRef?.setLogLevels?.(logger);", "+      // Logging may have been disabled before (\"logger: false\").", "+      this.staticInstanceRef ??= DEFAULT_LOGGER;", "+      return this.staticInstanceRef.setLogLevels?.(logger);"],
    },
    {
        project: "SciPy", pr: 27357, tryAt: "scipy", href: "https://github.com/scipy/scipy/pull/27357",
        says: "A photo filter gets an empty setting. Python", before: "crashes", after: "says what's wrong",
        file: "scipy/ndimage/_filters.py",
        change: ["+            if not footprint.any():", "+                raise ValueError(\"All-zero footprint is not supported.\")"],
    },
    {
        project: "haystack", pr: 14311, tryAt: "haystack", href: "https://github.com/deepset-ai/haystack/pull/14311",
        says: "An AI wants your OK for a flight to", before: "\\u6771\\u4eac", after: "東京",
        file: "haystack/hooks/human_in_the_loop/user_interfaces.py",
        change: ["-            default_val = json.dumps(v) if not isinstance(v, str) else v", "+            default_val = json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v"],
    },
    {
        project: "haystack", pr: 14279, tryAt: "haystack", href: "https://github.com/deepset-ai/haystack/pull/14279",
        says: "One AI asks another for a city. Back comes", before: "\\u6771\\u4eac", after: "東京",
        file: "haystack/tools/agent_tool.py",
        change: ["-    text = last_message.text or json.dumps(last_message.to_dict())", "+    text = last_message.text or json.dumps(last_message.to_dict(), ensure_ascii=False)"],
    },
];

/** A project's fixes, as they're told wherever the projects are listed. */
export const mergesOf = (project: string) => UPSTREAM.filter((u) => u.project === project).reverse();
