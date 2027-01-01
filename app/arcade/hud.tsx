"use client";
import { useEffect, useState } from "react";
import { neoLabel, type Neo } from "./field";
import { SHIELDS } from "./run-sim";

// What Asteroid Run and Free flight both show over the field.

export function Fuelling() {
    return (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="animate-pulse font-mono text-xs uppercase tracking-[0.3em] text-teal-300/80">Fuelling up…</p>
        </div>
    );
}

/** A red flash when hit, and a blue one, with a word, when a shield comes back (each at the time given). */
export function Flashes({ hitAt, shieldAt }: { hitAt: number; shieldAt: number }) {
    return (
        <>
            {hitAt > 0 && <div key={`hit-${hitAt}`} className="pointer-events-none absolute inset-0 animate-[arcade-hit_0.5s_ease-out_forwards] bg-rose-500/25" />}
            {shieldAt > 0 && (
                <div key={`shield-${shieldAt}`} className="pointer-events-none absolute inset-0 flex animate-[arcade-hit_1.2s_ease-out_forwards] items-center justify-center bg-sky-400/10">
                    <span className="font-mono text-sm uppercase tracking-[0.3em] text-sky-200">+1 shield</span>
                </div>
            )}
        </>
    );
}

export function Shields({ left }: { left: number }) {
    return (
        <>
            <p className="text-teal-300/80">Shields</p>
            <p className="mt-1 flex justify-end gap-1.5">
                {Array.from({ length: SHIELDS }, (_, i) => (
                    <span key={i} className={`block h-2.5 w-6 rounded-sm ${i < left ? "bg-teal-300 shadow-[0_0_8px_rgba(45,212,191,0.8)]" : "bg-white/10"}`} />
                ))}
            </p>
        </>
    );
}

export type Passing = { neo: Neo; at: number };
/** One of today's real asteroids, passing now (its caption), for a few seconds. */
export function usePassing() {
    const [passing, setPassing] = useState<Passing | null>(null);
    useEffect(() => {
        if (!passing) return;
        const id = window.setTimeout(() => setPassing(null), 4500);
        return () => window.clearTimeout(id);
    }, [passing]);
    return [passing, setPassing] as const;
}

export function PassingCaption({ neo, at }: Passing) {
    return (
        <div key={`neo-${at}`} className="pointer-events-none absolute inset-x-0 top-24 flex animate-[arcade-hit_4.5s_ease-in_forwards] justify-center px-4 sm:top-28">
            <p className={`rounded-full border bg-black/60 px-4 py-1.5 text-center font-mono text-[11px] uppercase tracking-[0.15em] backdrop-blur ${neo.hazardous ? "border-rose-400/50 text-rose-200" : "border-sky-300/40 text-sky-100"}`}>
                Real asteroid, passing Earth today · {neoLabel(neo)}
            </p>
        </div>
    );
}
