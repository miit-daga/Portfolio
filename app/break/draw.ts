import type { Backend, End, Part, Request, Spot } from "@/lib/backend";

// The site's machinery, drawn (stage.tsx): the wires, and every request on its way along them.

type Pt = [number, number];
type Shape = Record<Exclude<Spot, "out">, Pt>;
/** Where each part stands, in hundredths of the picture. */
export const WIDE: Shape = { in: [5, 50], lb: [23, 50], s1: [47, 16], s2: [47, 50], s3: [47, 84], cache: [71, 34], db: [91, 66] };
export const TALL: Shape = { in: [50, 3], lb: [50, 19], s1: [17, 43], s2: [50, 43], s3: [83, 43], cache: [28, 68], db: [72, 91] };

const COLOUR: Record<End | "asking", string> = { asking: "226,232,240", ok: "94,234,212", old: "252,211,77", failed: "248,113,113" };
const WIRES: [Spot, Spot][] = [["in", "lb"], ["lb", "s1"], ["lb", "s2"], ["lb", "s3"], ["s1", "cache"], ["s2", "cache"], ["s3", "cache"], ["cache", "db"]];
const ROUND: [Spot, Spot][] = [["s1", "db"], ["s2", "db"], ["s3", "db"]]; // the way with no cache
const DOTS_WIDE = 10; // a queue is drawn in rows of so many

/** What GSAP moves: how much of the wiring is drawn, and how alive each part looks. */
export type Film = { wire: number } & Record<Part, number>;
type Scene = { g: CanvasRenderingContext2D; w: number; h: number; shape: Shape; tall: boolean };

const spotOf = (s: Scene, p: Spot): Pt => {
    const [x, y] = s.shape[p === "out" ? "in" : p];
    return [(x * s.w) / 100, (y * s.h) / 100];
};

/** Partway along the wire from one to another: it leaves and arrives along the way things flow. An answer goes back round the outside. */
function along(s: Scene, from: Spot, to: Spot, k: number): Pt {
    const [a, d] = [spotOf(s, from), spotOf(s, to)];
    const flow = s.tall ? 1 : 0;
    const bend = (d[flow] - a[flow]) * 0.5;
    const [b, c]: [Pt, Pt] = [[...a], [...d]];
    b[flow] += bend;
    c[flow] -= bend;
    if (to === "out") {
        const side = s.tall ? s.w * 0.44 : s.h * 0.46;
        b[1 - flow] += side;
        c[1 - flow] += side * 0.7;
    }
    const u = 1 - k;
    const at = (i: 0 | 1) => u ** 3 * a[i] + 3 * u * u * k * b[i] + 3 * u * k * k * c[i] + k ** 3 * d[i];
    return [at(0), at(1)];
}

function wire(s: Scene, from: Spot, to: Spot, { drawn, alive }: { drawn: number; alive: number }) {
    const { g } = s;
    g.strokeStyle = `rgba(148,163,184,${0.09 + 0.2 * alive})`;
    g.setLineDash(alive < 0.5 ? [3, 7] : []);
    g.beginPath();
    for (let i = 0; i <= 28 * drawn; i++) g[i ? "lineTo" : "moveTo"](...along(s, from, to, i / 28));
    g.stroke();
}

function dot(s: Scene, [x, y]: Pt, colour: string, r: number) {
    const { g } = s;
    g.fillStyle = `rgba(${colour},0.16)`;
    g.beginPath();
    g.arc(x, y, r * 2.7, 0, 7);
    g.fill();
    g.fillStyle = `rgba(${colour},0.95)`;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
}

/** Those waiting at a part, in rows under it. */
function queue(s: Scene, p: Spot, waiting: Request[], drop: number) {
    const [x, y] = spotOf(s, p);
    const gap = s.tall ? 6.5 : 8;
    waiting.slice(0, 60).forEach((_, i) => dot(s, [x + ((i % DOTS_WIDE) - (DOTS_WIDE - 1) / 2) * gap, y + drop + Math.floor(i / DOTS_WIDE) * gap], "251,146,60", 1.7));
}

export function drawAll(s: Scene, b: Backend, film: Film) {
    const { g, w, h } = s;
    g.clearRect(0, 0, w, h);
    g.lineWidth = 1.4;
    for (const [from, to] of WIRES) {
        const ends = [from, to].map((p) => (p in film ? film[p as Part] : 1));
        wire(s, from, to, { drawn: film.wire, alive: Math.min(...ends) });
    }
    if (film.cache < 1) for (const [from, to] of ROUND) wire(s, from, to, { drawn: 1 - film.cache, alive: Math.min(film[from as Part], film.db) });
    g.setLineDash([]);
    const waiting = new Map<Spot, Request[]>();
    for (const r of b.requests()) {
        if (r.phase === "waiting") waiting.set(r.to, [...(waiting.get(r.to) ?? []), r]);
        if (r.phase !== "going") continue;
        const k = Math.min(1, r.went);
        dot(s, along(s, r.from, r.to, k), COLOUR[r.end ?? "asking"], r.end ? 2.7 : 2.2);
    }
    for (const [p, list] of waiting) queue(s, p, list, s.tall ? 42 : 50);
}
