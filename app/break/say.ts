import type { News, Part } from "@/lib/backend";

// What's happening to the site (break.tsx), in plain words.

export const NAMES: Record<Part, string> = { s1: "Server 1", s2: "Server 2", s3: "Server 3", cache: "Cache", db: "Database" };
export const JOBS: Record<Part, string> = { s1: "makes pages", s2: "makes pages", s3: "makes pages", cache: "keeps copies", db: "keeps it all" };

const OFF: Record<Part, string> = {
    s1: "Server 1 is off, and what it was in the middle of is lost.",
    s2: "Server 2 is off, and what it was in the middle of is lost.",
    s3: "Server 3 is off, and what it was in the middle of is lost.",
    cache: "The cache is off. Every page now has to come from the database, which is slower.",
    db: "The database is off. Pages the cache remembers still work; the rest have nowhere to come from.",
};

const REST = {
    noticed: (p: Part) => `The load balancer has noticed that ${NAMES[p]} is gone. Its visitors go to the others now.`,
    welcomed: (p: Part) => `${NAMES[p]} is back, and gets visitors again.`,
    slowed: () => "The database still answers, but it takes over a second each time. That's worse than it sounds: everyone who asks it keeps a worker busy.",
    quick: () => "The database is quick again.",
    tripped: () => "Too many calls to the database have failed, so the site has stopped asking. It shows an older copy of those pages instead.",
    mended: () => "The database answers again, so the site is asking it again.",
    stuck: () => "Every worker is now waiting for the database. Nobody gets through, not even for pages the cache has. This is how one bad part takes a whole site down.",
    swamped: () => "More is coming in than can be answered. The queues are filling up.",
    nobody: () => "There's no server left. Every visitor gets an error.",
    calm: () => "Everyone's being answered again.",
};

export function tell(n: News): { text: string; good: boolean } {
    if (n.kind === "off") return { text: OFF[n.part], good: false };
    if (n.kind === "on") return { text: `${NAMES[n.part]} is on again.`, good: true };
    const part = "part" in n ? n.part : "db";
    return { text: REST[n.kind](part), good: ["noticed", "welcomed", "tripped", "mended", "quick", "calm"].includes(n.kind) };
}
