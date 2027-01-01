import { AU, L1_DIST, RADIUS, type Mission, type Scene, type Step } from "./missions";

// Where the spacecraft is at each step of the replay (./journeys.tsx), `t` seconds
// into it: round its orbit as Kepler has it, slow at the far end and fast at the near
// one. In thousands of km from the middle of what it goes round; x toward the far
// end, y across the orbit, z out of it.

export type P3 = [x: number, y: number, z: number];
const MM = 1 / 1000;

/** How far round (as an angle at the middle of its ellipse) an orbit is, at a fraction of its period. */
export function turned(e: number, frac: number) {
    const M = frac * Math.PI * 2;
    let E = M;
    for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    return E;
}
const ellipse = (rp: number, ra: number) => {
    const [a, e] = [(rp + ra) / 2, (ra - rp) / (ra + rp)];
    const b = a * Math.sqrt(1 - e * e);
    // (its low point on the left, its far end on the right)
    return { e, at: (E: number): P3 => [-a * (Math.cos(E) - e) * MM, b * Math.sin(E) * MM, 0] };
};

export type Now = {
    at: P3;
    /** a moment later, for which way it's going */
    next: P3;
    /** how far along its line, 0 to 1 */
    head: number;
    /** how hard its engine burns, and whether that's to brake */
    burn: number;
    braking?: boolean;
    /** over once this reaches 1 (a landing, a crossing) */
    done?: number;
};
export type Way = { points: P3[]; closed: boolean; now: (t: number) => Now };

const POINTS = 360;
const loopTime = (st: Step) => (st.kind === "cruise" ? 14 : 7 + 6 * Math.min(1, (st.orbit?.[1] ?? 0) / 150000) ** 0.6);

/** Low lunar orbits (under 200 km up) differ by a few km, far under a pixel: close up, heights over the Moon are drawn this much taller. */
export const tallness = (st: Step) => (st.scene === "moon" && st.view <= 3400 ? 6 : 1);
/** And the low point over the Earth, a couple of hundred km up, this much higher: to scale it would lie along the Earth's edge. */
export const LOW_LIFT = 6;
export const middleOf = (scene: Scene): "earth" | "moon" | "mars" => (scene === "moon" || scene === "mars" ? scene : "earth");

function round(st: Step, half: boolean, real: boolean): Way {
    const R = RADIUS[middleOf(st.scene)];
    const tall = real ? 1 : tallness(st);
    const lift = !real && st.scene === "earth" ? LOW_LIFT : tall;
    const [lo, hi] = [R + st.orbit![0] * lift, R + st.orbit![1] * tall];
    const { e, at } = ellipse(lo, hi);
    const loop = loopTime(st);
    const whole = half ? 0.5 : 1;
    const place = (f: number) => at(turned(e, f));
    const braking = st.scene !== "earth";
    return {
        closed: !half,
        points: Array.from({ length: POINTS + 1 }, (_, i) => at((i / POINTS) * Math.PI * 2 * whole)),
        now(t) {
            const f = ((t / loop) % 1) * whole;
            // the engine fires as it passes the low point
            const from = Math.min(f, 1 - f) * loop;
            return { at: place(f), next: place(f + 0.0005), head: turned(e, f) / (Math.PI * 2 * whole), burn: st.kind === "separate" ? 0 : Math.max(0, 1 - (from / 0.5) ** 4), braking };
        },
    };
}

/** From the low point down to 69 degrees south, and stopped. */
const LANDS_IN = 26;
function landing(st: Step): Way {
    const R = RADIUS.moon;
    const top = st.orbit![0] * tallness(st);
    const [from, to] = [Math.PI, Math.PI * 2 - (69.37 * Math.PI) / 180];
    const place = (f: number): P3 => {
        const a = from + (to - from) * f;
        const r = (R + top * (1 - f * f)) * MM;
        return [Math.cos(a) * r, Math.sin(a) * r, 0];
    };
    return {
        closed: false,
        points: Array.from({ length: POINTS + 1 }, (_, i) => place(i / POINTS)),
        now(t) {
            // (quickly round to where the braking ends; the rest is seen from close by)
            const f = Math.min(1, t / 6);
            return { at: place(f), next: place(f + 0.001), head: f, burn: f < 1 ? 1 : 0, braking: true, done: Math.min(1, t / LANDS_IN) };
        },
    };
}

// (the planets would be specks, and it says how much bigger they are drawn)
export const [BIG_SUN, BIG_WORLD] = [20, 900];
export const CROSSING = 297; // days, from the last burn to Mars
export const [EARTH_OUT, MARS_OUT] = [AU, 1.524 * AU];
/** Half an orbit round the Sun: out from the Earth's (right) to Mars's (left). */
function toMars(st: Step): Way {
    const { e, at } = ellipse(EARTH_OUT, MARS_OUT);
    const flip = ([x, y, z]: P3): P3 => [-x, y, z];
    const loop = loopTime(st);
    return {
        closed: false,
        points: Array.from({ length: POINTS + 1 }, (_, i) => flip(at((i / POINTS) * Math.PI))),
        now(t) {
            // (a pause at the arrival before it goes again)
            const f = Math.min(1, (t % (loop + 3)) / loop);
            return { at: flip(at(turned(e, f / 2))), next: flip(at(turned(e, f / 2 + 0.0005))), head: turned(e, f / 2) / Math.PI, burn: f < 0.02 ? 1 : 0, done: f };
        },
    };
}

/** Out to L1, curving a little; and the loop round it, seen from the side (its shape is schematic). */
const crossing = (u: number): P3 => [-L1_DIST * u * MM, Math.sin(u * Math.PI) * 260 * (1 - u * 0.4), 30 * Math.sin(u * Math.PI)];
const halo = (f: number): P3 => {
    const a = f * Math.PI * 2;
    return [-L1_DIST * MM + Math.cos(a) * 90, Math.sin(a) * 300, Math.cos(a) * 150];
};
const along = (path: (f: number) => P3, closed: boolean, loop: number): Way => ({
    closed,
    points: Array.from({ length: POINTS + 1 }, (_, i) => path(i / POINTS)),
    now(t) {
        const f = (t / loop) % 1;
        return { at: path(f), next: path(f + 0.001), head: f, burn: !closed && f < 0.03 ? 1 : 0, done: f };
    },
});

/** Its way as it's drawn, or (`real`) exactly as it was. */
export function wayOf(st: Step, real = false): Way | null {
    if (st.scene === "sun") return toMars(st);
    if (st.scene === "l1") return st.kind === "halo" ? along(halo, true, 16) : along(crossing, false, loopTime(st));
    if (!st.orbit) return null;
    return st.kind === "land" ? landing(st) : round(st, st.kind === "transfer", real);
}
/** The steps before this one in the same scene, whose orbits still show. */
export const earlier = (m: Mission, si: number) => m.steps.slice(0, si).filter((s) => s.scene === m.steps[si].scene && (s.orbit || s.scene === "l1"));
