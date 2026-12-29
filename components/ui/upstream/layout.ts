import { UPSTREAM, UPSTREAM_PROJECTS } from "@/constants/upstream";

// Where everything is on the graph of what was merged (graph.tsx), for it and for the film
// that tells it (film.ts).

/** All of them, a project's earlier ones before its later ones. */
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
// one after. The merges are in columns, the same on every line: where one is says nothing
// about when it was
const [FIRST, LAST, STEPS] = [6, 90, 17];
const STEP = (LAST - FIRST) / STEPS;
const COLUMNS = [5, 12]; // the steps where branches leave: a project's first merge, and its second
const columnsFor = (merges: number) => (merges <= COLUMNS.length ? COLUMNS : Array.from({ length: merges }, (_, k) => 1 + Math.round((k * (STEPS - 4)) / (merges - 1))));
const LEAVES = ORDER.map((u) => {
    const same = ORDER.filter((o) => o.project === u.project);
    return columnsFor(same.length)[same.indexOf(u)];
});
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
