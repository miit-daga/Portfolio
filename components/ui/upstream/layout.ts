import { UPSTREAM, UPSTREAM_PROJECTS } from "@/constants/upstream";

// Where everything is on the graph of what was merged (graph.tsx), for it and for the film
// that tells it (film.ts).

/** By the day they were merged, oldest first, whichever line they're on: time runs left to right along all of them. */
export const ORDER = [...UPSTREAM].reverse();
/** What the film goes near for: the first merge into each of the top three projects. The rest are drawn as it ends. */
export const CLOSE_UPS = UPSTREAM_PROJECTS.slice(0, 3).flatMap((p) => ORDER.find((u) => u.project === p.name) ?? []);
export const rowOf = (project: string) => UPSTREAM_PROJECTS.findIndex((p) => p.name === project);

/** The project's line, in px from its row's top; how far a branch drops below it; and a row's height. */
export type Fit = { LINE: number; DIP: number; ROW: number };
// On a wide screen, where a name and what it is share a line, it's closer set, so that five
// rows and the panel still fit a laptop's
export const ROOMY: Fit = { LINE: 54, DIP: 28, ROW: 120 };
export const CLOSE_SET: Fit = { LINE: 38, DIP: 20, ROW: 90 };
export const WIDE = "(min-width: 1024px)";
export const PAD = 16; // px above the first project's row
export const [LEFT, RIGHT] = [4, 96]; // the ends of the lines, in %

// Across the graph, in %: a milestone at every step, most of them other people's commits. A
// branch leaves from one, Miit's own commit is right under the next, and it's merged at the
// one after. Two in a row into the same project have someone else's between them, as they did
const [FIRST, LAST] = [6, 90];
const inARow = (i: number) => i > 0 && ORDER[i - 1].project === ORDER[i].project;
const LEAVES = ORDER.map((_, i) => 2 * i + ORDER.filter((_, n) => n <= i && inARow(n)).length); // at which step
const STEPS = LEAVES[LEAVES.length - 1] + 2;
const STEP = (LAST - FIRST) / STEPS;
/** How wide a branch is. */
export const SLOT = 2 * STEP;
export const leaveAt = (i: number) => FIRST + STEP * LEAVES[i];
export const mergeAt = (i: number) => leaveAt(i) + SLOT;
/** Where other people's commits are on a project's line: everywhere but where he merged. */
export const dotsOf = (project: string) => {
    const merged = ORDER.flatMap((u, i) => (u.project === project ? [LEAVES[i] + 2] : []));
    return Array.from({ length: STEPS + 1 }, (_, n) => n).filter((n) => !merged.includes(n)).map((n) => FIRST + STEP * n);
};

/** A branch, in a box 100 wide, stretched to its slot. */
export const branch = (dip: number) => `M0,0 C20,0 14,${dip} 34,${dip} L66,${dip} C86,${dip} 80,0 100,0`;
