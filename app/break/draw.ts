import { drawSparks, type Spark } from "./sparks";
import { QUEUE, type Backend, type End, type Part, type Spot } from "@/lib/backend";

// The site's machinery, drawn (stage.tsx): the wires, and every request on its way along them.

type Pt = [number, number];
type Shape = Record<Exclude<Spot, "out">, Pt>;
/** Where each part stands, in hundredths of the picture. */
export const WIDE: Shape = { in: [5, 50], lb: [23, 50], s1: [47, 16], s2: [47, 50], s3: [47, 84], cache: [71, 34], db: [91, 66] };
export const TALL: Shape = { in: [50, 3], lb: [50, 17], s1: [17, 38], s2: [50, 38], s3: [83, 38], cache: [28, 62], db: [72, 82] };

const COLOUR: Record<End | "asking", string> = { asking: "226,232,240", ok: "94,234,212", old: "252,211,77", failed: "248,113,113" };
const WIRES: [Spot, Spot][] = [["in", "lb"], ["lb", "s1"], ["lb", "s2"], ["lb", "s3"], ["s1", "cache"], ["s2", "cache"], ["s3", "cache"], ["cache", "db"]];
const ROUND: [Spot, Spot][] = [["s1", "db"], ["s2", "db"], ["s3", "db"]]; // the way with no cache
const ACROSS = 10; // places in a row of a waiting room
const PLACES: Record<Part, number> = { s1: QUEUE, s2: QUEUE, s3: QUEUE, cache: ACROSS, db: 50 };
const COME_AND_GO = 0.07; // how much of the way it fades in, or out, in a frame

/** What GSAP moves: how much of the wiring is drawn, and how alive each part looks. (`rooms`: how much of each waiting room shows.) */
export type Film = { wire: number; sparks: Spark[]; rooms: Record<Part, number> } & Record<Part, number>;
type Scene = { g: CanvasRenderingContext2D; w: number; h: number; shape: Shape; tall: boolean };

export const spotOf = (s: Pick<Scene, "shape" | "w" | "h">, p: Spot): Pt => {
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
        const side = s.tall ? s.w * 0.36 : s.h * 0.46;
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

/**
 * The waiting room under a part: so many places, always the same ones, taken from the first
 * and given up from the last, so it keeps its shape however fast people come and go.
 */
function room(s: Scene, p: Part, taken: number, shown: number) {
    const { g, tall } = s;
    const [x, y] = spotOf(s, p);
    const gap = tall ? 7 : 9;
    const [wide, high] = [ACROSS * gap + 8, (PLACES[p] / ACROSS) * gap + 8];
    const [left, top] = [x - wide / 2, y + (tall ? 34 : 40)];
    const full = taken >= PLACES[p];
    g.globalAlpha = shown;
    // (solid, so those on their way past go behind it)
    g.fillStyle = "#140d0b";
    g.strokeStyle = full ? "rgba(248,113,113,0.75)" : "rgba(251,146,60,0.35)";
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(left, top, wide, high, 6);
    g.fill();
    g.stroke();
    for (let i = 0; i < PLACES[p]; i++) {
        g.fillStyle = i < taken ? (full ? "#f87171" : "#fb923c") : "rgba(251,146,60,0.14)";
        g.beginPath();
        g.arc(left + 4 + ((i % ACROSS) + 0.5) * gap, top + 4 + (Math.floor(i / ACROSS) + 0.5) * gap, tall ? 1.9 : 2.4, 0, 7);
        g.fill();
    }
    g.globalAlpha = 1;
}

/** One's own visit, so it can be found among the rest: on its way, or over the part it's kept at. */
function drawMine(s: Scene, b: Backend) {
    const { g } = s;
    for (const r of b.requests().filter((q) => q.trail)) {
        const [x, y] = r.phase === "going" ? along(s, r.from, r.to, Math.min(1, r.went)) : spotOf(s, r.to);
        const at: Pt = [x, r.phase === "going" ? y : y - (s.tall ? 40 : 48)];
        dot(s, at, r.end ? COLOUR[r.end] : "255,255,255", 6);
        g.font = "600 13px system-ui, sans-serif";
        g.textAlign = "center";
        g.lineWidth = 4;
        g.strokeStyle = "#07090c";
        g.strokeText("You", at[0], at[1] - 14);
        g.fillStyle = "#fff";
        g.fillText("You", at[0], at[1] - 14);
    }
}

/** The waiting rooms come and go gently, whether or not anyone is looking. */
export function easeRooms(b: Backend, film: Film) {
    for (const p of Object.keys(PLACES) as Part[]) film.rooms[p] += ((b.queued(p) > 0 ? 1 : 0) - film.rooms[p]) * COME_AND_GO;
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
    for (const r of b.requests()) if (r.phase === "going") dot(s, along(s, r.from, r.to, Math.min(1, r.went)), COLOUR[r.end ?? "asking"], r.end ? 2.7 : 2.2);
    easeRooms(b, film);
    for (const p of Object.keys(PLACES) as Part[]) if (film.rooms[p] > 0.02) room(s, p, b.queued(p), film.rooms[p]);
    drawMine(s, b);
    drawSparks(g, film.sparks);
}
