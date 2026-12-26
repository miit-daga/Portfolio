import { broken } from "@/lib/chaos";
import { SERVERS, type Backend, type Part, type Safety } from "@/lib/backend";

// A minute on call (app/break): things break when they like, faster as it goes on, and
// whoever's on call has to see it and put it right. The site doesn't stop asking a dead
// database by itself, or there'd be little to do. What counts is how many visitors still got their page.

export const SHIFT_S = 60;
export type Fault = Part | "slow" | "crowd";
type Due = { at: number; what: Fault };
const PARTS: Part[] = [...SERVERS, "cache", "db"];
const FIRST_S = 2.5;
/** What the site does for itself meanwhile. */
export const ON_CALL: Safety = { retry: true, breaker: false };

/** What's going to go wrong, and when: a different thing each time, closer and closer together. */
export function planShift(random: () => number = Math.random): Due[] {
    const all: Due[] = [];
    let was: Fault | null = null;
    for (let at = FIRST_S; at < SHIFT_S - 5; at += 7.2 - 3.4 * (at / SHIFT_S) + random() * 1.5) {
        const could: Fault[] = [...PARTS, "slow", "crowd"].filter((f): f is Fault => f !== was);
        // (nothing too hard to begin with)
        const from = all.length < 2 ? could.filter((f) => f !== "db" && f !== "slow") : could;
        was = from[Math.floor(random() * from.length)];
        all.push({ at, what: was });
    }
    return all;
}

/** Breaks it, if it isn't broken already. */
export function strike(b: Backend, what: Fault) {
    if (what === "crowd") return;
    if (what === "slow") b.setSlow(true);
    else if (b.up[what]) b.flip(what);
}
/** Puts right what someone has pressed: a part that's off, or a database that's slow. */
export function mend(b: Backend, part: Part) {
    if (!b.up[part]) b.flip(part);
    else if (part === "db" && b.slow()) b.setSlow(false);
    else return false;
    return true;
}
export const allFine = (b: Backend) => broken(b) === 0;

export const RUSH = 165; // visitors a second: busy enough that it matters how fast one is
export const CROWD = { more: 180, for: 4 };

/** What a share of visitors answered comes to, for whoever was on call. (A server that dies takes a few with it, so 98% is about the best there is.) */
export function verdict(answered: number): string {
    if (answered >= 0.975) return "That's as good as hands can do. Big sites promise 99.9%, and nobody's fast enough for that: it's why they're built to put themselves right.";
    if (answered >= 0.94) return "Good. Most visitors never knew.";
    if (answered >= 0.87) return "Not bad for a first night, but people noticed. There'd be a meeting about this one.";
    return "It made the news. This is why sites are built to look after themselves.";
}
/** How long a year that would leave a site down. */
export function sayDown(answered: number) {
    const hours = (1 - answered) * 365.25 * 24;
    if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} minutes`;
    return hours < 48 ? `${Math.round(hours)} ${Math.round(hours) === 1 ? "hour" : "hours"}` : `${Math.round(hours / 24)} days`;
}
