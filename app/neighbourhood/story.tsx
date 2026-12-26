"use client";
import { useRef } from "react";
import { gsap, riseWords, useMotion } from "@/lib/motion";
import { WORLDS, likeThing, metresOut, nextStarKm, sayMetres, sayStar, sayWalk, wideMm, type Size } from "@/lib/neighbourhood";
import type { Telling } from "./use-map";

// What each of them would be here: how far off, how long a walk, and how big.

export const LAST = WORLDS.length + 1; // the next star
function mm(n: number) {
    if (n < 10) return `${n.toFixed(1)} mm`;
    if (n < 100) return `${n.toFixed(0)} mm`;
    return n < 1000 ? `${(n / 10).toFixed(0)} cm` : `${(n / 1000).toFixed(1)} m`;
}
const MORE: Record<string, string> = {
    Mercury: "In between there's nothing at all.",
    Earth: "Everyone who has ever lived, lived on that.",
    Mars: "A few of our robots have driven about on that.",
    Jupiter: "All the other planets together would weigh less than half as much.",
    Saturn: "With its rings, a little over twice as wide.",
    Neptune: "It's the last of the planets. After it, there's nothing much for a very long way.",
};

function tellOf({ at, size, sun }: Telling): { name: string; big: string; said: string } {
    if (at === 0) return { name: "The Sun", big: `${size.name[0].toUpperCase()}${size.name.slice(1)}`, said: `${mm(size.metres * 1000)} wide, in the middle of the map. Everything else is as small, and as far off, as that makes it.` };
    if (at === LAST) return { name: "The next star", big: sayStar(nextStarKm(size), sun), said: `Proxima Centauri. It would be ${size.metres < 1 ? "a little ball" : "a small sun"}, ${mm(size.metres * 154)} wide, and there'd be next to nothing in between.` };
    const w = WORLDS[at - 1];
    const wide = wideMm(w, size);
    return { name: w.name, big: sayMetres(metresOut(w, size)), said: `${sayWalk(metresOut(w, size))[0].toUpperCase()}${sayWalk(metresOut(w, size)).slice(1)}. It would be ${mm(wide)} wide: ${likeThing(wide)}. ${MORE[w.name] ?? ""}` };
}

export function Story(telling: Telling) {
    const box = useRef<HTMLDivElement>(null);
    const { name, big, said } = tellOf(telling);
    const which = `${telling.at}${telling.size.id}`;
    useMotion(box, () => {
        riseWords("[data-big]", { each: 0.05 });
        gsap.from("[data-said]", { y: 12, opacity: 0, duration: 0.5, delay: 0.15, ease: "power2.out" });
    }, which);
    return (
        <div key={which} ref={box} aria-live="polite" className="min-h-[11.5rem]">
            <p className="text-base text-amber-100">{name}</p>
            <p data-big className="font-display text-[clamp(1.9rem,3vw,2.6rem)] font-bold leading-[1.05] tracking-tight">
                {big}
            </p>
            <p data-said className="mt-2 text-base leading-snug text-neutral-200">
                {said}
            </p>
        </div>
    );
}

export function SizeChoice({ size, sizes, onSize }: { size: Size; sizes: Size[]; onSize: (s: Size) => void }) {
    return (
        <fieldset>
            <legend className="text-sm text-neutral-300">Make the Sun the size of</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
                {sizes.map((s) => (
                    <button key={s.id} type="button" aria-pressed={s.id === size.id} onClick={() => onSize(s)} className={`h-9 rounded-lg border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${s.id === size.id ? "border-amber-200 bg-amber-200/15 text-amber-100" : "border-white/20 bg-black/40 text-neutral-200 hover:border-white/50"}`}>
                        {s.name}
                    </button>
                ))}
            </div>
        </fieldset>
    );
}
