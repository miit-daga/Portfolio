import type { CSSProperties } from "react";

// The hero astronaut's pictures: NASA's 3D model of the Extravehicular Mobility
// Unit (free to use, without copyright), posed the way people float, with India's
// flag on the sleeve, and path traced once. One sheet of 11 x 3:
//   rest             the same picture as /hero/astronaut.webp
//   w0..w3           the arm coming up
//   w3 w4 w5         a wave's outward half; w3 w6 w7 its inward half
//   t00..t23         a full turn, 15 degrees at a time; t00 is the resting side
// The scripts that drew them are kept with the owner's notes, not in the repo.

const COLS = 11;
const ROWS = 3;
const NAMES = ["rest", ...Array.from({ length: 8 }, (_, i) => `w${i}`), ...Array.from({ length: 24 }, (_, i) => `t${String(i).padStart(2, "0")}`)];
export type Sheet = string;

export const FRAME: Record<Sheet, { x: number; y: number }> = Object.fromEntries(
    NAMES.map((n, i) => [n, { x: ((i % COLS) / (COLS - 1)) * 100, y: (Math.floor(i / COLS) / (ROWS - 1)) * 100 }]),
);

export const SHEET_STYLE: CSSProperties = { backgroundImage: "url(/hero/astronaut-moves.webp)", backgroundSize: `${COLS * 100}% ${ROWS * 100}%` };

const SWING = ["w4", "w5", "w5", "w4", "w3", "w6", "w7", "w7", "w6", "w3"];
/** Up, twice over and back, and down again. */
export const WAVE = { ms: 62, frames: ["w0", "w1", "w2", "w3", ...SWING, ...SWING, "w2", "w1", "w0"] };

/** The picture for a turn of `t` 24ths, either way round. */
export const turnFrame = (t: number): Sheet => `t${String((((Math.round(t) % 24) + 24) % 24)).padStart(2, "0")}`;

export type Pt = { x: number; y: number };
// Where things are on him, as parts of his picture
export const ATTACH: Pt = { x: 0.31, y: 0.22 }; // the top of the pack, where the cable clips on
export const NOZZLES: Pt[] = [
    { x: 0.32, y: 0.5 },
    { x: 0.4, y: 0.52 },
];
export const VISOR: Pt = { x: 0.515, y: 0.213 };
