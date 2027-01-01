"use client";
import { useEffect, useRef, useState } from "react";
import { NOWHERE, placeOf, startPresence, usePresence } from "@/lib/presence";
import { CalmLoop } from "./calm-loop";

// Other explorers aboard right now (lib/presence.ts). <Presence /> runs the
// check-ins for the page and, now and then, notes an arrival; <ExplorersLine />
// is the footer's line; the flight path draws their ships (flight-path.tsx).

const NOTE_GAP = 3 * 60_000;

/** The check-ins, and a quiet note when someone comes aboard (at most every few minutes). */
export function Presence() {
    const { arrived } = usePresence();
    const [note, setNote] = useState<{ place: string; at: number } | null>(null);
    const lastNote = useRef(0);
    useEffect(() => startPresence(), []);
    useEffect(() => {
        if (!arrived || arrived.at - lastNote.current < NOTE_GAP) return;
        setNote(arrived);
        lastNote.current = arrived.at;
    }, [arrived]);
    // (its own effect: another arrival mustn't call off the hiding of the one showing)
    useEffect(() => {
        if (!note) return;
        const id = window.setTimeout(() => setNote(null), 5000);
        return () => window.clearTimeout(id);
    }, [note]);
    if (!note) return null;
    return (
        // (on phones it would sit on low power mode's notice: low-power.tsx)
        <div key={note.at} role="status" className="[[data-low-power=on]_&]:max-sm:hidden pointer-events-none fixed inset-x-4 top-20 z-[5000] flex justify-center duration-500 sm:bottom-28 sm:top-auto">
            <p className="rounded-2xl border border-sky-200/25 bg-black/80 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-center text-sky-100 sm:rounded-full">
                <span aria-hidden className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-sky-200 align-middle shadow-[0_0_6px_rgba(165,214,240,0.9)]" />
                {note.place === NOWHERE ? "Someone just came aboard" : `Someone in ${note.place} just came aboard`}
            </p>
        </div>
    );
}

/** "3 other explorers aboard now · Berlin, Tokyo…", or nothing when it's just you. */
export function ExplorersLine() {
    const { explorers } = usePresence();
    if (!explorers.length) return null;
    const places = [...new Set(explorers.map(placeOf))];
    const shown = places.slice(0, 3).join(", ") + (places.length > 3 ? ` and ${places.length - 3} more` : "");
    return (
        <p data-sky-avoid className="text-balance px-6 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-neutral-400 sm:tracking-[0.2em]">
            <CalmLoop className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-sky-200 align-middle" />
            {explorers.length === 1 ? "1 other explorer" : `${explorers.length} other explorers`} aboard now · {shown}
        </p>
    );
}
