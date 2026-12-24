// Stack the Station's rules, apart from the drawing, so the server can replay
// a build (app/api/leaderboard) and count its modules itself: a posted score
// is the server's, not the browser's.
//
// A module's slide is worked out from the time since it appeared, not moved
// a little each frame, so the same drop times give the same station on any
// device. A build is its drop times, in seconds, rounded to the millisecond.
// Today's station seeds which side each module comes from and how fast it
// slides by the date.

import { seededRandom } from "./seed";

export const H = 0.5; // a module's height
export const BASE = 3.2; // the hub's width and depth
export const PERFECT = 0.08; // within this of the one below counts as perfect
export const RANGE = 4.2; // how far a module swings either side

// Special modules, one now and then, and what each does once it's set down:
// solar wings power the crane, so the next module slides slower; a dome gives
// the crew a view, so the next one's Perfect is easier; a docking port calls a
// supply ship, which docks (and brings parts to grow the station back) if the
// next module lands Perfect. And between them, debris: it knocks into the next
// module, which comes in faster. They come at the same heights for everyone
// (on today's station, in an order set by the date).
export type Special = "solar" | "dome" | "port";
export const SPECIAL_EVERY = 6;
const EASY_PERFECT = 0.17;
const SUPPLY = 0.22;
export type Next = { special: Special | null; slow: boolean; easy: boolean; supply: boolean; debris: boolean };

export type Slab = { w: number; d: number; x: number; z: number; y: number };
export type Moving = { axis: "x" | "z"; side: number; speed: number };
export type Stack = { layers: Slab[]; moving: Moving | null; streak: number; over: boolean; rnd: () => number; daily: boolean; next: Next; first: number };
export type Drop =
    | { kind: "miss"; at: Slab; axis: "x" | "z"; sign: number }
    | { kind: "perfect"; placed: Slab; streak: number; docked: boolean }
    | { kind: "cut"; placed: Slab; cut: Slab; axis: "x" | "z"; sign: number };

export const roundTime = (s: number) => Math.round(s * 1000) / 1000;

function spawn(s: Stack, speed: number) {
    const axis: "x" | "z" = s.layers.length % 2 ? "x" : "z";
    // it comes in from one side (on today's station, either)
    const side = s.daily && s.rnd() < 0.5 ? 1 : -1;
    s.moving = { axis, side, speed };
}

const KINDS: Special[] = ["solar", "dome", "port"];
/** The special module at this height, if there is one (the hub is 0). */
export const specialAt = (s: Pick<Stack, "first">, n: number): Special | null => (n >= 4 && (n - 4) % SPECIAL_EVERY === 0 ? KINDS[((n - 4) / SPECIAL_EVERY + s.first) % 3] : null);
/** Whether debris knocks the module at this height. */
export const debrisAt = (n: number) => n >= 7 && (n - 7) % SPECIAL_EVERY < 2;

/** A new build: the hub, and the first module coming in. */
export function newStack(day?: string | null): Stack {
    const s: Stack = { layers: [{ w: BASE, d: BASE, x: 0, z: 0, y: 0 }], moving: null, streak: 0, over: false, rnd: day ? seededRandom(`stack:${day}`) : Math.random, daily: !!day, next: { special: null, slow: false, easy: false, supply: false, debris: false }, first: day ? Math.floor(seededRandom(`stack-x:${day}`)() * 3) : 0 };;
    spawn(s, 3.2);
    return s;
}

/** How far the sliding module is from the one below, along its axis, this long after it appeared. */
export function offsetAt(m: Moving, t: number) {
    // back and forth between the two ends, starting at its side's end
    const u = (m.speed * Math.max(0, t)) % (4 * RANGE);
    return m.side * (Math.abs(u - 2 * RANGE) - RANGE);
}

/** Where the sliding module is, this long after it appeared. */
export function movingAt(s: Stack, t: number): Slab {
    const top = s.layers[s.layers.length - 1];
    const off = offsetAt(s.moving!, t);
    return { w: top.w, d: top.d, x: s.moving!.axis === "x" ? top.x + off : top.x, z: s.moving!.axis === "z" ? top.z + off : top.z, y: top.y + H };
}

/** Drop the sliding module, t seconds after it appeared. */
export function drop(s: Stack, t: number): Drop {
    const top = s.layers[s.layers.length - 1];
    const m = s.moving!;
    const at = movingAt(s, t);
    const along = m.axis === "x" ? at.x - top.x : at.z - top.z;
    const size = m.axis === "x" ? top.w : top.d;
    const over = Math.abs(along);
    const was = s.next;
    const sign = Math.sign(along) || 1;
    s.moving = null;
    if (over >= size) {
        // missed it entirely: the module falls, and that's the build
        s.over = true;
        return { kind: "miss", at, axis: m.axis, sign };
    }
    let result: Drop;
    if (over <= (was.easy ? EASY_PERFECT : PERFECT)) {
        // perfect: snapped onto the one below, and five in a row grows it back a little
        s.streak += 1;
        const placed = { ...at, x: top.x, z: top.z };
        if (s.streak >= 5) {
            if (m.axis === "x") placed.w = Math.min(BASE, placed.w + 0.25);
            else placed.d = Math.min(BASE, placed.d + 0.25);
        }
        // the supply ship, waiting on a Perfect, docks: its parts grow it back both ways
        const docked = was.supply;
        if (docked) {
            placed.w = Math.min(BASE, placed.w + SUPPLY);
            placed.d = Math.min(BASE, placed.d + SUPPLY);
        }
        s.layers.push(placed);
        result = { kind: "perfect", placed, streak: s.streak, docked };
    } else {
        s.streak = 0;
        const keep = size - over;
        const placed = { ...at };
        const cut = { ...at };
        if (m.axis === "x") {
            placed.w = keep;
            placed.x = top.x + along / 2;
            cut.w = over;
            cut.x = placed.x + sign * (keep / 2 + over / 2);
        } else {
            placed.d = keep;
            placed.z = top.z + along / 2;
            cut.d = over;
            cut.z = placed.z + sign * (keep / 2 + over / 2);
        }
        s.layers.push(placed);
        result = { kind: "cut", placed, cut, axis: m.axis, sign };
    }
    // what the module just set down does for the next, and what's coming at it
    const n = s.layers.length;
    s.next = { special: specialAt(s, n), slow: was.special === "solar", easy: was.special === "dome", supply: was.special === "port", debris: debrisAt(n) };
    const speed = Math.min(8, 3.2 + n * 0.09) * (s.daily ? 0.85 + s.rnd() * 0.4 : 1) * (s.next.slow ? 0.7 : 1) * (s.next.debris ? 1.25 : 1);
    spawn(s, speed);
    return result;
}

/** The modules a build stood, from its drop times (null if they aren't a real build). */
export function replay(drops: unknown, day?: string | null): number | null {
    if (!Array.isArray(drops) || drops.length < 1 || drops.length > 6000) return null;
    const s = newStack(day);
    for (const d of drops) {
        // (a person needs a moment between drops; nor is a module held for minutes)
        if (typeof d !== "number" || !Number.isFinite(d) || d < 0.05 || d > 600) return null;
        if (s.over) return null; // drops after the build ended
        drop(s, roundTime(d));
    }
    return s.layers.length - 1;
}
