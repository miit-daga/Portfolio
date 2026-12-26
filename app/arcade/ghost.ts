import { decodeTape, encodeTape } from "./tape";

// Your ghost: your best attempt at a field that's the same each time (today's,
// or a ring race), kept in this browser as its input and flown again beside you
// by the same simulation. A daily one lasts its day.

type Kept = { field: string; score: number; tape: string };
export type Ghost = { score: number; samples: number[][] };

const KEY = (game: string) => `arcade-ghost-${game}`;

function read(game: string): Kept | null {
    try {
        const k = JSON.parse(localStorage.getItem(KEY(game)) || "null");
        const whole = [k?.field, k?.tape].every((v) => typeof v === "string") && Number.isFinite(k?.score);
        return whole ? k : null;
    } catch {
        return null;
    }
}

/** The ghost of this field, if there is one. (`field` names everything that makes it the same field.) */
export function loadGhost(game: string, field: string, width: number, delta: boolean[], max: number): Ghost | null {
    const k = read(game);
    if (!k || k.field !== field) return null;
    const samples = decodeTape(k.tape, width, delta, max);
    return samples?.length ? { score: k.score, samples } : null;
}

/** Keeps this attempt if it's the best yet on its field (the lowest, where `lower` is better); says whether it was. */
export function keepGhost(game: string, field: string, { score, samples }: Ghost, delta: boolean[], lower = false): boolean {
    const k = read(game);
    if (k && k.field === field && (lower ? k.score <= score : k.score >= score)) return false;
    try {
        localStorage.setItem(KEY(game), JSON.stringify({ field, score, tape: encodeTape(samples, delta) } satisfies Kept));
        return true;
    } catch {
        return false;
    }
}
