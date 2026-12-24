import { TOUR, runScore, runStyle, type Run } from "./run-sim";

// Asteroid Run's goals: three at a time, small ones first. Meet one in a run
// and the next takes its place. Which are done is kept in this browser.

/** What a run has done so far that its simulation doesn't keep. */
export type Did = { frags: number; powers: number; smashed: number; shields: number; belts: number; charged: number; round: number; cleanRound: number; firstHit: number };
export const nothingYet = (): Did => ({ frags: 0, powers: 0, smashed: 0, shields: 0, belts: 0, charged: 0, round: -1, cleanRound: -1, firstHit: Infinity });

export type Goal = { id: string; text: string; met: (s: Run, d: Did) => boolean };
const stop = (key: string) => TOUR.findIndex((w) => w.key === key);

export const GOALS: Goal[] = [
    { id: "frag3", text: "Grab 3 fragments", met: (_, d) => d.frags >= 3 },
    { id: "close3", text: "Make 3 close calls", met: (s) => s.close.n >= 3 },
    { id: "t30", text: "Last 30 seconds", met: (s) => s.time >= 30 },
    { id: "earth", text: "Go round Earth", met: (_, d) => d.round >= stop("earth") },
    { id: "chain3", text: "3 close calls in a row", met: (s) => s.close.best >= 3 },
    { id: "power", text: "Catch a star or a boost", met: (_, d) => d.powers >= 1 },
    { id: "belt", text: "Slip through a belt cleanly", met: (_, d) => d.belts >= 1 },
    { id: "comet", text: "Ride a comet's tail for 2 seconds", met: (s) => s.comet.ridden >= 2 },
    { id: "clean40", text: "40 seconds before the first hit", met: (s, d) => s.time >= 40 && d.firstHit >= 40 },
    { id: "moon", text: "Go round the Moon", met: (_, d) => d.round >= stop("moon") },
    { id: "smash3", text: "Shatter 3 rocks with a star or a boost", met: (_, d) => d.smashed >= 3 },
    { id: "close12", text: "Make 12 close calls", met: (s) => s.close.n >= 12 },
    { id: "shield", text: "Win back a shield", met: (_, d) => d.shields >= 1 },
    { id: "s750", text: "Score 750", met: (s) => runScore(s) >= 750 },
    { id: "charged", text: "Grab a charged fragment in a storm", met: (_, d) => d.charged >= 1 },
    { id: "chain6", text: "6 close calls in a row", met: (s) => s.close.best >= 6 },
    { id: "mars", text: "Go round Mars before anything hits you", met: (_, d) => d.cleanRound >= stop("mars") },
    { id: "belt2", text: "Two belts, cleanly, in one run", met: (_, d) => d.belts >= 2 },
    { id: "style500", text: "500 style in one run", met: (s) => runStyle(s) >= 500 },
    { id: "jupiter", text: "Go round Jupiter", met: (_, d) => d.round >= stop("jupiter") },
    { id: "s1500", text: "Score 1,500", met: (s) => runScore(s) >= 1500 },
    { id: "chain10", text: "10 close calls in a row", met: (s) => s.close.best >= 10 },
    { id: "neptune", text: "Go round Neptune", met: (_, d) => d.round >= stop("neptune") },
    { id: "style2000", text: "2,000 style in one run", met: (s) => runStyle(s) >= 2000 },
];

const KEY = "arcade-run-goals";
export function goalsDone(): string[] {
    try {
        const d = JSON.parse(localStorage.getItem(KEY) || "[]");
        return Array.isArray(d) ? d.filter((x) => GOALS.some((g) => g.id === x)) : [];
    } catch {
        return [];
    }
}
export function markGoal(id: string) {
    try {
        localStorage.setItem(KEY, JSON.stringify([...new Set([...goalsDone(), id])]));
    } catch {
        /* ignore */
    }
}
/** The three to go for now. */
export const goalsNow = () => {
    const done = new Set(goalsDone());
    return GOALS.filter((g) => !done.has(g.id)).slice(0, 3);
};
