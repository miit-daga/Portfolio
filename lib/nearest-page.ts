import { EXPERIMENTS } from "@/constants/experiments";
import { SECTIONS } from "@/constants/sections";

// What someone may have meant by an address that isn't here (app/not-found-page.tsx).

export type Place = { href: string; title: string };
type Known = Place & { words: string };

const MORE: Record<string, string> = {
    "about-me": "about bio who",
    workex: "work experience job career",
    education: "study university college school",
    "skills-achievements": "skills achievements awards stack",
    projects: "projects work portfolio code github",
    publications: "publications papers research patents",
    contact: "contact email hire message connect",
};
const KNOWN: Known[] = [
    ...SECTIONS.map((s) => ({ href: `/#${s.id}`, title: s.id === "contact" ? "Contact" : s.label, words: MORE[s.id] })),
    { href: "/resume", title: "Resume", words: "resume cv" },
    { href: "/brief", title: "The one-page version", words: "brief summary short" },
    { href: "/terminal.html", title: "The terminal", words: "terminal shell console cli" },
    { href: "/arcade", title: "Crew arcade", words: "arcade games play" },
    { href: "/isro", title: "India in space", words: "isro india satellites chandrayaan" },
    { href: "/time-machine", title: "Time machine", words: "time machine history versions old" },
    { href: "/log", title: "Engineering log", words: "log blog posts writing engineering" },
    { href: "/status", title: "Mission status", words: "status uptime health" },
    { href: "/quick-seed", title: "Quick Seed", words: "quick seed" },
    { href: "/bugs", title: "Meet the bugs I fixed", words: "bugs open source fixes mongoose typescript-eslint scipy nestjs haystack mingo django rest framework drf pull requests" },
    { href: "/privacy", title: "Privacy", words: "privacy cookies" },
    { href: "/terms", title: "Terms", words: "terms conditions" },
    ...EXPERIMENTS.map((e) => ({ href: e.href, title: e.title, words: `${e.href.slice(1)} ${e.words}` })),
];
const USUAL = ["/#projects", "/resume", "/#contact"];
const MOST = 3;
// (they're in every address, and say nothing of where it goes)
const SMALL = new Set("a an and are as at by for from in is it its my not of on one or our page that the this to was what who with you your".split(" "));
const FAR = 0.34; // of a word's letters wrong: past this it's another word

/** How many letters would have to change to make one word the other. */
export function slips(a: string, b: string) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
    }
    return row[b.length];
}

/** From 0, the same word, to 1, nothing alike; one that's only been cut short is close. */
function unlike(typed: string, word: string) {
    if (typed.length > 2 && word.startsWith(typed)) return typed === word ? 0 : 0.1;
    return slips(typed, word) / Math.max(typed.length, word.length);
}

const wordsOf = (path: string) => path.toLowerCase().replace(/\.\w+$/, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !SMALL.has(w));

/** The pages nearest to what was typed, best first; the usual ones, and `sure` false, when nothing's near. */
export function nearestPages(path: string): { sure: boolean; places: Place[] } {
    const typed = wordsOf(path);
    const near = KNOWN.map((k) => {
        const words = wordsOf(k.words);
        const off = typed.map((t) => Math.min(...words.map((w) => unlike(t, w))));
        return { k, off: Math.min(1, ...off) };
    })
        .filter((n) => n.off <= FAR)
        .sort((a, b) => a.off - b.off);
    const found = near.length ? near.map((n) => n.k) : USUAL.flatMap((h) => KNOWN.filter((k) => k.href === h));
    return { sure: near.length > 0, places: found.slice(0, MOST).map(({ href, title }) => ({ href, title })) };
}
