import { TILE, type View } from "@/lib/neighbourhood";

// What the map is made of, as the page (street-map.ts) and the thread that draws it
// (map.worker.ts) both see it: square pictures of the ground, at whole zooms, that
// moving only slides and scales, and a sharp still of wherever it comes to rest.

export type Screen = { w: number; h: number; /** where the view's middle is on it */ cx: number; cy: number };
/** A sharp picture of the whole screen: from where, and how many dots to a pixel. */
export type StillAsk = { view: View; screen: Screen; k: number };
/** `names`: tiles of data wanted for the names on them. */
export type Ask = { cells: string[]; still: StillAsk | null; names: string[] };
export type Name = { text: string; x: number; y: number; rank: number };
export type Street = { text: string; lines: number[][] };
export type Told =
    | { kind: "cell"; key: string; picture: ImageBitmap }
    | { kind: "still"; ask: StillAsk; picture: ImageBitmap }
    | { kind: "names"; key: string; names: Name[]; streets: Street[] };

export const DEEPEST = 14; // the last zoom there's data for; past it, it's drawn bigger
export type Spot = { key: string; x: number; y: number; side: number };

/** The zoom whose squares are drawn at a view: each is some 480 to 950 pixels across. */
export const levelOf = (z: number) => Math.max(0, Math.floor(z - 0.9));

/** The squares of a zoom that are on the screen, and where each goes. */
export function squaresOn(v: View, s: Screen, level: number): Spot[] {
    const [many, side] = [2 ** level, TILE * 2 ** (v.z - level)];
    const [left, top] = [v.x * many - s.cx / side, v.y * many - s.cy / side];
    const all: Spot[] = [];
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(many, top + s.h / side); y++) {
        for (let x = Math.floor(left); x < left + s.w / side; x++) all.push({ key: `${level}/${((x % many) + many) % many}/${y}`, x: (x - left) * side, y: (y - top) * side, side });
    }
    return all;
}

/** The nearest there is to a square: itself, or one farther out that has it in it; and which part of that it is. */
export function nearest<T>(key: string, get: (key: string) => T | undefined, upTo = 99) {
    let [z, x, y] = key.split("/").map(Number);
    let [dx, dy, share] = [0, 0, 1];
    for (let i = 0; i <= upTo && z >= 0; i++) {
        const it = get(`${z}/${x}/${y}`);
        if (it) return { it, dx, dy, share, key: `${z}/${x}/${y}` };
        [dx, dy, share] = [(dx + (x % 2)) / 2, (dy + (y % 2)) / 2, share / 2];
        [z, x, y] = [z - 1, Math.floor(x / 2), Math.floor(y / 2)];
    }
    return null;
}

/** The data a square is drawn from: its own, or past the deepest, what it's a part of. */
export function dataFor(key: string) {
    const [z, x, y] = key.split("/").map(Number);
    const by = 2 ** Math.max(0, z - DEEPEST);
    return `${Math.min(z, DEEPEST)}/${Math.floor(x / by)}/${Math.floor(y / by)}`;
}
