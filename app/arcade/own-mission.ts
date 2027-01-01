import { RING_OUTER, fly, type Body, type Kind, type Level, type Probe } from "./assist-sim";

// Gravity Assist's own missions: laid out by a player, flown by the same
// physics as the rest, and sent to a friend as a link. The link holds the
// layout and the shot that won it (a mission can only be sent once it's been
// won), and the shot is flown again when it's opened, so the time to beat is
// always a real one.

/** Own missions' place among the levels (which count from 0; today's is -1). */
export const OWN = -2;
export type Piece = { kind: Kind; x: number; y: number; flyby?: boolean; moving?: boolean; target?: boolean };
export type Shot = { angle: number; power: number; t: number };
export const MAX_PIECES = 12;
/** How far out a piece can go. */
export const EDGE = { x: 50, y: 27 };

// each kind's size and pull, and its letter in a link
const LOOK: Partial<Record<Kind, { r: number; mu: number; code: string; name: string; colour: string }>> = {
    earth: { r: 2.4, mu: 30, code: "e", name: "Earth", colour: "#60a5fa" },
    mars: { r: 1.95, mu: 60, code: "m", name: "Mars", colour: "#f0845a" },
    neptune: { r: 3.45, mu: 400, code: "n", name: "Neptune", colour: "#5b8def" },
    saturn: { r: 4.8, mu: 900, code: "s", name: "Saturn", colour: "#e8d4a2" },
    jupiter: { r: 6, mu: 2200, code: "j", name: "Jupiter", colour: "#d8b48c" },
    sun: { r: 6.75, mu: 2000, code: "u", name: "The Sun", colour: "#fbbf24" },
    blackhole: { r: 2.3, mu: 4200, code: "h", name: "Black hole", colour: "#fb923c" },
    rock: { r: 0.95, mu: 0, code: "r", name: "Asteroid", colour: "#a3a3a3" },
};
export const PALETTE = (["mars", "neptune", "saturn", "jupiter", "sun", "blackhole", "rock"] as const).map((kind) => ({ kind: kind as Kind, ...LOOK[kind]! }));
export const pieceName = (k: Kind) => LOOK[k]?.name ?? k;
/** What a probe can be sent to: a planet. */
export const canBeTarget = (k: Kind) => k === "mars" || k === "neptune" || k === "saturn" || k === "jupiter";
export const canBeFlyby = (k: Kind) => canBeTarget(k) || k === "sun" || k === "blackhole";
export const pieceRadius = (k: Kind) => LOOK[k]!.r;
/** The room it takes: for Saturn, out to its rings' edge (they're solid). */
export const pieceRoom = (k: Kind) => LOOK[k]!.r * (k === "saturn" ? RING_OUTER : 1);

const FIRST_DRAFT: Piece[] = [
    { kind: "earth", x: -40, y: -10 },
    { kind: "jupiter", x: -4, y: 4 },
    { kind: "mars", x: 36, y: -8, target: true },
];

// what the movers go round: the first sun, or black hole
const heart = (ps: Piece[]) => ps.find((p) => p.kind === "sun") ?? ps.find((p) => p.kind === "blackhole");
export const canMove = (ps: Piece[], p: Piece) => canBeTarget(p.kind) && !!heart(ps);

/** The pieces as a mission the game can fly (its target -1 while none is picked). */
export function toLevel(ps: Piece[]): Level {
    const c = heart(ps);
    const bodies: Body[] = ps.map((p) => {
        const { r, mu } = LOOK[p.kind]!;
        if (p.moving && c && canBeTarget(p.kind)) {
            const R = Math.max(1, Math.hypot(p.x - c.x, p.y - c.y));
            return { kind: p.kind, r, mu, orbit: { around: [c.x, c.y], R, period: 16 * Math.pow(R / 22, 1.5), phase: Math.atan2(p.y - c.y, p.x - c.x) } };
        }
        return { kind: p.kind, r, mu, at: [p.x, p.y] };
    });
    const target = ps.findIndex((p) => p.target);
    const flyby = ps.flatMap((p, i) => (p.flyby && !p.target && canBeFlyby(p.kind) ? [i] : []));
    return {
        name: "Your own mission",
        brief: target < 0 ? "" : `Reach ${pieceName(ps[target].kind)}${flyby.length ? `, past ${flyby.map((i) => pieceName(ps[i].kind).replace(/^The /, "the ").replace(/^Black/, "the black")).join(" and ")} on the way` : ""}.`,
        fact: "",
        bodies,
        start: 0,
        target,
        flyby: flyby.length ? flyby : undefined,
        par: 3,
    };
}

/** What's still wrong with the layout, or null. */
export function wrongWith(ps: Piece[]): string | null {
    if (!ps.some((p) => p.target)) return "Pick a planet and make it the target.";
    for (let i = 0; i < ps.length; i++)
        for (let j = i + 1; j < ps.length; j++) {
            const gap = Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) - pieceRoom(ps[i].kind) - pieceRoom(ps[j].kind);
            const need = ps[i].kind === "rock" && ps[j].kind === "rock" ? -0.5 : 1;
            if (gap < need) return `${pieceName(ps[i].kind)} and ${pieceName(ps[j].kind).replace(/^The /, "the ")} are touching. Move them apart.`;
        }
    return null;
}

const b36 = (n: number, w: number) => Math.max(0, Math.round(n)).toString(36).padStart(w, "0");
// (half a unit is as finely as a piece is placed, so a link gives back exactly the same layout)
export const snap = (v: number, edge: number) => Math.round(Math.max(-edge, Math.min(edge, v)) * 2) / 2;

/** The layout and its winning shot, for a link: ?game=assist&m=... */
function encodeMission(ps: Piece[], shot: Shot) {
    const pieces = ps.map((p) => LOOK[p.kind]!.code + b36((p.x + 60) * 2, 2) + b36((p.y + 40) * 2, 2) + ((p.target ? 1 : 0) + (p.flyby ? 2 : 0) + (p.moving ? 4 : 0))).join("");
    return [pieces, Math.round(shot.angle * 1e5), Math.round(shot.power * 1e5), Math.round(shot.t * 1000)].join(".");
}

/** A link's mission: its pieces, and the sender's flight if it still arrives. Null if the link is damaged. */
export function decodeMission(code: string): { pieces: Piece[]; flight: Probe; shot: Shot } | null {
    const m = /^((?:[a-z][0-9a-z]{4}[0-7]){2,12})\.(-?\d{1,7})\.(\d{4,6})\.(\d{1,7})$/.exec(code);
    if (!m) return null;
    const kinds = new Map(Object.entries(LOOK).map(([k, l]) => [l!.code, k as Kind]));
    const pieces: Piece[] = [];
    for (let i = 0; i < m[1].length; i += 6) {
        const kind = kinds.get(m[1][i]);
        const f = Number(m[1][i + 5]);
        const x = parseInt(m[1].slice(i + 1, i + 3), 36) / 2 - 60;
        const y = parseInt(m[1].slice(i + 3, i + 5), 36) / 2 - 40;
        if (!kind || (kind === "earth") !== (i === 0) || Math.abs(x) > EDGE.x || Math.abs(y) > EDGE.y) return null;
        pieces.push({ kind, x, y, target: !!(f & 1) || undefined, flyby: !!(f & 2) || undefined, moving: !!(f & 4) || undefined });
    }
    if (pieces.filter((p) => p.target).length !== 1 || !pieces.every((p) => !p.target || canBeTarget(p.kind)) || wrongWith(pieces)) return null;
    const shot = { angle: Number(m[2]) / 1e5, power: Number(m[3]) / 1e5, t: Number(m[4]) / 1000 };
    if (shot.power < 0.1 || shot.power > 1 || shot.t > 9999) return null;
    const flight = fly(toLevel(pieces), shot.angle, shot.power, shot.t);
    return flight.state === "arrived" ? { pieces, flight, shot } : null;
}
/** The shot as a link will carry it (rounded), if it still arrives; the time it takes. */
export function sendable(ps: Piece[], shot: Shot) {
    const code = encodeMission(ps, shot);
    const back = decodeMission(code);
    return back ? { code, cs: Math.max(1, Math.round(back.flight.flight * 100)) } : null;
}

const KEY = "arcade-own-mission";
export function loadDraft(): Piece[] {
    try {
        const d = JSON.parse(localStorage.getItem(KEY) || "null");
        if (Array.isArray(d) && d[0]?.kind === "earth" && d.length <= MAX_PIECES && d.every((p) => LOOK[p.kind as Kind] && Number.isFinite(p.x) && Number.isFinite(p.y))) return d;
    } catch {
        /* ignore */
    }
    return FIRST_DRAFT.map((p) => ({ ...p }));
}
export function saveDraft(ps: Piece[]) {
    try {
        localStorage.setItem(KEY, JSON.stringify(ps));
    } catch {
        /* ignore */
    }
}
