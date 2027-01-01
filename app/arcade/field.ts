// What Asteroid Run and Free flight fetch ahead of a run: today's real
// asteroids (app/api/space-today) and, for the open field, a seed the server
// signs (lib/run-seed.ts), so that a run never waits for them.

import { todayKey } from "./seed";

/** One of today's real asteroids, from NASA. */
export type Neo = { name: string; d: number; v: number; ld: number; hazardous: boolean };
export const neoLabel = (n: Neo) => `${n.name} · ≈${n.d} m · ${n.v} km/s${n.hazardous ? " · potentially hazardous" : ""}`;

// (the server takes a seed for three hours, and the run has to fit in that too)
const FRESH_MS = 2 * 3_600_000;

export function fieldSupplies(game: "run" | "flight", onNeos: (n: Neo[]) => void) {
    let todays: Neo[] = [];
    let todaysDay = "";
    let dealt: { seed: number; token: string; at: number } | null = null;
    let waiting = false;
    let gone = false;
    const askNeos = () => {
        const day = todayKey();
        return fetch("/api/space-today", { signal: AbortSignal.timeout?.(8000) })
            .then((r) => r.json())
            .then((d: { asteroids?: Neo[] | null }) => {
                todays = Array.isArray(d?.asteroids) ? d.asteroids.slice(0, 8) : [];
                todaysDay = day;
                onNeos(todays);
            })
            .catch(() => onNeos(todays));
    };
    const askSeed = () =>
        fetch(`/api/run-seed?game=${game}`, { cache: "no-store", signal: AbortSignal.timeout?.(8000) })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { seed?: unknown; token?: unknown } | null) => {
                if (d && typeof d.seed === "number" && typeof d.token === "string") dealt = { seed: d.seed, token: d.token, at: Date.now() };
            })
            .catch(() => {});
    askNeos();
    askSeed();
    return {
        /** today's asteroids, as a run takes them */
        today: () => todays,
        /** the dealt seed, for one run (the next is asked for); null offline */
        take() {
            const d = dealt;
            dealt = null;
            askSeed();
            return d;
        },
        /**
         * Before a run: if what it needs isn't here, or has gone stale (today's
         * asteroids from another day, a seed too old to be taken), fetch it and
         * then `go`, once. True while the run has to wait.
         */
        later(daily: boolean, go: () => void) {
            const stale = daily ? todaysDay !== todayKey() : !!dealt && Date.now() - dealt.at > FRESH_MS;
            if (!stale) return false;
            if (!waiting) {
                waiting = true;
                (daily ? askNeos() : askSeed()).then(() => {
                    waiting = false;
                    if (!gone) go();
                });
            }
            return true;
        },
        dispose() {
            gone = true;
        },
    };
}

/** The pointer locked to a game's canvas, so the mouse steers without leaving it. */
export function pointerLock(cv: HTMLCanvasElement) {
    const locked = () => document.pointerLockElement === cv;
    return {
        locked,
        lockPointer() {
            if (locked() || !cv.requestPointerLock) return;
            try {
                const p = cv.requestPointerLock() as unknown as Promise<void> | undefined;
                p?.catch?.(() => {});
            } catch {
                /* not allowed here: steer with the pointer instead */
            }
        },
        unlockPointer() {
            if (locked()) document.exitPointerLock();
        },
    };
}
