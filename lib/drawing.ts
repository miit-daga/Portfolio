import { MAIL_ID } from "@/lib/light-mail";

// The picture everyone draws (app/drawing): a sheet of paper for each month, to which
// each visitor may add one line a day. What a line is, and what it may be, is worked out
// the same way by the page it's drawn on and the server that keeps it (app/api/drawing).

/** The paper is square, and this many steps across. */
export const SIDE = 4096;
/** A pen's ink: how long a line may be, and how short. */
export const INK = SIDE * 2.5;
export const SHORTEST = SIDE * 0.05;
const MOST_POINTS = 180;
export const MOST_LINES = 900; // on one sheet

export type Point = [x: number, y: number];
export type Line = { id: string; ink: number; path: string; from: string | null; at: number };
export type Sheet = { now: number; month: string; lines: Line[]; /** how many lines each month has */ months: Record<string, number> };

// ---- months ----------------------------------------------------------------------

export const monthOf = (t: number) => new Date(t).toISOString().slice(0, 7);
export const isMonth = (v: unknown): v is string => typeof v === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(v);
/** When a month's sheet is taken down and framed. */
export const framedAt = (month: string) => Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 1);
export const sayMonth = (month: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.parse(`${month}-01`));

export type Ink = { name: string; hex: string };
// Each month has its own four inks, so no two pictures in the gallery look alike
const INKS = [
    "Payne's grey 36454f, Ice blue 4f86a3, Holly red 9c2a2a, Fir 2f5d4a",
    "Rose madder a8324a, Plum 5c2a4d, Slate 46525e, Old rose bd6b78",
    "Sap green 5a7a2c, Crocus 6b4fa0, Umber 5b4332, Forsythia c8911a",
    "Cobalt 2a52a0, Moss 6f7d35, Coral d0604a, Lilac 8269b0",
    "Viridian 2c7a67, Poppy c8402b, Indigo 2f3b73, Straw b98f2c",
    "Ultramarine 2b3fae, Sea green 35857a, Tangerine d66c1e, Charcoal 3a3a3c",
    "Monsoon blue 37597a, Leaf 3f7d3a, Mango d98c18, Brick 9a4330",
    "Teal 1f6f78, Fuchsia b0307a, Olive 6d6a2c, Night 262a45",
    "Rust a8481f, Ochre b98426, Bottle green 24513f, Mulberry 6a2c48",
    "Burnt sienna a4552b, Crimson a3202f, Sepia 4f3a2a, Marigold d38c14",
    "Smoke 5a5f66, Ember c4522a, Aubergine 46284a, Lake blue 3c6e91",
    "Midnight blue 1f2f5c, Oxblood 7d1f28, Pine 28563f, Old gold ad7d24",
].map((month): Ink[] => month.split(", ").map((ink) => ({ name: ink.slice(0, -7), hex: `#${ink.slice(-6)}` })));
export const inksOf = (month: string) => INKS[Number(month.slice(5)) - 1];

// ---- a line ----------------------------------------------------------------------

export const lengthOf = (pts: Point[]) => pts.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - pts[i][0], y - pts[i][1]), 0);

/** How far a point is from the stretch between two others. */
export function awayFrom([px, py]: Point, [ax, ay]: Point, [bx, by]: Point) {
    const [dx, dy] = [bx - ax, by - ay];
    const along = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - ax - along * dx, py - ay - along * dy);
}

/** The same line without the points it can do without (Ramer, Douglas and Peucker's way). */
function without(pts: Point[], give: number): Point[] {
    const keep = new Set([0, pts.length - 1]);
    const spans = [[0, pts.length - 1]];
    for (let span = spans.pop(); span; span = spans.pop()) {
        const [a, b] = span;
        let [far, at] = [give, -1];
        for (let i = a + 1; i < b; i++) {
            const d = awayFrom(pts[i], pts[a], pts[b]);
            if (d > far) [far, at] = [d, i];
        }
        if (at < 0) continue;
        keep.add(at);
        spans.push([a, at], [at, b]);
    }
    return pts.filter((_, i) => keep.has(i));
}

/** A line as it's kept: no more points than it needs, or than there's room for. */
export function thin(pts: Point[]) {
    let give = 4;
    let out = without(pts, give);
    while (out.length > MOST_POINTS) out = without(pts, (give *= 1.5));
    return out;
}

// Each number is two characters, of 64 kinds: 0 to 4095
const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const two = (v: number) => {
    const n = Math.max(0, Math.min(SIDE - 1, Math.round(v)));
    return DIGITS[n >> 6] + DIGITS[n & 63];
};
export const pack = (pts: Point[]) => pts.map(([x, y]) => two(x) + two(y)).join("");

/** The points of a packed line; none if it isn't one. */
export function unpack(path: string): Point[] {
    if (path.length % 4 || path.length > MOST_POINTS * 4 || !/^[\w-]+$/.test(path)) return [];
    const at = (i: number) => DIGITS.indexOf(path[i]) * 64 + DIGITS.indexOf(path[i + 1]);
    return Array.from({ length: path.length / 4 }, (_, i): Point => [at(i * 4), at(i * 4 + 2)]);
}

/** Whether it's a line someone could have drawn here with one pen. */
export function canBe(path: string) {
    const long = lengthOf(unpack(path));
    return long >= SHORTEST && long <= INK * 1.01;
}

/** A line as it was stored; null if it's damaged. */
export function readLine(json: string): Line | null {
    try {
        const l: Partial<Line> | null = JSON.parse(json);
        const { id, ink, path, from = null, at } = l ?? {};
        if (typeof id !== "string" || !MAIL_ID.test(id) || typeof path !== "string" || !canBe(path)) return null;
        return typeof ink === "number" && typeof at === "number" ? { id, ink, path, from, at } : null;
    } catch {
        return null;
    }
}

/** The line nearest a spot on the paper, if there's one near enough to mean. */
export function lineAt(lines: { line: Line; pts: Point[] }[], spot: Point, near: number) {
    let [best, found] = [near, null as Line | null];
    for (const { line, pts } of lines) {
        for (let i = 1; i < pts.length; i++) {
            const d = awayFrom(spot, pts[i - 1], pts[i]);
            if (d < best) [best, found] = [d, line];
        }
    }
    return found;
}
