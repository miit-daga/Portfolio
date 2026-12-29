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
export const DOTS = Array.from({ length: 16 }, (_, i) => 6 + i * 5.55); // other people's commits

// Across the graph, in %: each merge has a slot, in that order
const START = 4;
export const SLOT = (92 - START) / ORDER.length;
export const mergeAt = (i: number) => START + SLOT * (i + 1) - SLOT * 0.12;
export const leaveAt = (i: number) => START + SLOT * i + SLOT * 0.18;

/** A branch, in a box 100 wide, stretched to its slot. */
export const branch = (dip: number) => `M0,0 C20,0 14,${dip} 34,${dip} L66,${dip} C86,${dip} 80,0 100,0`;
