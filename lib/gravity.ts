// Two windows, one gravity (app/gravity): each open window is a star, standing where the
// window is on the screen, with planets and dust of its own going round it. Every star
// pulls on everything, whichever window it's in. Distances are the screen's own pixels.

export type Star = { id: string; x: number; y: number };
/** What pulls: a star, or the black hole that stars too close together become. */
export type Pull = { x: number; y: number; gm: number; hole: boolean; ids: string[] };
/** Bodies, packed: x, y, vx, vy for each. */
export type Bodies = Float32Array;

export const PLANETS = 4;
export const DUST = 240;
export const COUNT = PLANETS + DUST;
const GM = 1.5e6; // so that 150 px out, once round takes about 9 seconds
const SOFT = 16; // no pull grows without end
export const MERGE = 120; // nearer than this, two stars are one black hole
const EATEN = { star: 34, hole: 30 };
const LOST = 1900;
const DISC = 270; // within this, dust settles back into going round
const SETTLE = 0.5;

/** The stars as they pull: those close enough together, joined. */
export function pulls(stars: Star[]): Pull[] {
    const out: Pull[] = [];
    for (const s of [...stars].sort((a, b) => (a.id < b.id ? -1 : 1))) {
        const near = out.find((p) => Math.hypot(p.x - s.x, p.y - s.y) < MERGE);
        if (!near) {
            out.push({ x: s.x, y: s.y, gm: GM, hole: false, ids: [s.id] });
            continue;
        }
        const n = near.ids.length;
        Object.assign(near, { x: (near.x * n + s.x) / (n + 1), y: (near.y * n + s.y) / (n + 1), gm: near.gm + GM, hole: true });
        near.ids.push(s.id);
    }
    return out;
}

const orbitOf = (i: number, random: () => number) => (i < PLANETS ? 88 + i * 46 : 62 + 210 * Math.sqrt(random()));

/** Puts body `i` on a circle round `p`. */
export function place(b: Bodies, i: number, p: Pull, random = Math.random) {
    const r = orbitOf(i, random) * (p.hole ? 1.25 : 1);
    const a = random() * Math.PI * 2;
    const v = Math.sqrt((p.gm * r * r) / (r * r + SOFT * SOFT) ** 1.5);
    b.set([p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, -Math.sin(a) * v, Math.cos(a) * v], i * 4);
}
export function startBodies(p: Pull, random = Math.random): Bodies {
    const b = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) place(b, i, p, random);
    return b;
}

function nearest(x: number, y: number, all: Pull[]) {
    let best = all[0];
    let d = Infinity;
    for (const p of all) {
        const e = Math.hypot(p.x - x, p.y - y);
        if (e < d) [best, d] = [p, e];
    }
    return { p: best, d };
}

/** Eases dust near a star back into going round it, the way it's already turning. */
function settle(b: Bodies, k: number, p: Pull, d: number, dt: number) {
    const [rx, ry] = [(b[k] - p.x) / d, (b[k + 1] - p.y) / d];
    const turn = rx * b[k + 3] - ry * b[k + 2] < 0 ? -1 : 1;
    const v = Math.sqrt((p.gm * d * d) / (d * d + SOFT * SOFT) ** 1.5) * turn;
    const e = Math.min(1, SETTLE * dt);
    b[k + 2] += (-ry * v - b[k + 2]) * e;
    b[k + 3] += (rx * v - b[k + 3]) * e;
}

/** Moves one window's bodies on by `dt` seconds. What falls in, or is flung away, starts again round `home`. */
export function step(b: Bodies, all: Pull[], home: Pull, dt: number, random = Math.random) {
    for (let i = 0; i < b.length / 4; i++) {
        const k = i * 4;
        let [ax, ay] = [0, 0];
        for (const p of all) {
            const [dx, dy] = [p.x - b[k], p.y - b[k + 1]];
            const f = p.gm / (dx * dx + dy * dy + SOFT * SOFT) ** 1.5;
            ax += dx * f;
            ay += dy * f;
        }
        b[k + 2] += ax * dt;
        b[k + 3] += ay * dt;
        b[k] += b[k + 2] * dt;
        b[k + 1] += b[k + 3] * dt;
        const { p, d } = nearest(b[k], b[k + 1], all);
        if (d < (p.hole ? EATEN.hole : EATEN.star) || d > LOST) place(b, i, home, random);
        else if (d < DISC) settle(b, k, p, d, i < PLANETS ? dt * 0.4 : dt);
    }
}
