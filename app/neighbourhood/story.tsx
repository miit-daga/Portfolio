"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { gsap, riseWords, useMotion } from "@/lib/motion";
import { PROBE, WORLDS, lightTakes, likeThing, metresOut, nextStarKm, pace, probeYear, sayDays, sayMetres, sayPace, sayStar, sayTime, sayWalk, wideMm, type Size } from "@/lib/neighbourhood";
import { toldOf } from "./orbits";
import type { Telling, useMap } from "./use-map";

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
    Neptune: "It's the last of the planets.",
};

function tellOf({ at, size, sun }: Telling): { name: string; big: string; said: string } {
    if (at === 0) return { name: "The Sun", big: `${size.name[0].toUpperCase()}${size.name.slice(1)}`, said: `${mm(size.metres * 1000)} wide, in the middle of the map. Everything else is as small, and as far off, as that makes it.` };
    if (at === LAST) return { name: "The next star", big: sayStar(nextStarKm(size), sun), said: `Proxima Centauri. It would be ${size.metres < 1 ? "a little ball" : "a small sun"}, ${mm(size.metres * 154)} wide, and there'd be next to nothing in between.` };
    const w = WORLDS[at - 1];
    if (w.name === PROBE) return { name: PROBE, big: sayMetres(metresOut(w, size)), said: `The farthest thing anyone has ever sent. It left in 1977, and at this size it gets ${sayMetres(probeYear(size))} farther every year.` };
    const wide = wideMm(w, size);
    return { name: w.name, big: sayMetres(metresOut(w, size)), said: `${sayWalk(metresOut(w, size))[0].toUpperCase()}${sayWalk(metresOut(w, size)).slice(1)}. It would be ${mm(wide)} wide: ${likeThing(wide)}. ${MORE[w.name] ?? ""}` };
}

export function Story({ door, ...telling }: Telling & { door: ReactNode }) {
    const box = useRef<HTMLDivElement>(null);
    const { name, big, said } = tellOf(telling);
    const which = `${telling.at}${telling.size.id}`;
    useMotion(box, () => {
        riseWords("[data-big]", { each: 0.05 });
        gsap.from("[data-said]", { y: 12, opacity: 0, duration: 0.5, delay: 0.15, ease: "power2.out" });
    }, which);
    return (
        <div key={which} ref={box} aria-live="polite" className="min-h-[13rem]">
            <RealSize at={telling.at} size={telling.size} beside />
            <p className="text-base text-amber-100">{name}</p>
            <p data-big className="font-display text-[clamp(1.9rem,3vw,2.6rem)] font-bold leading-[1.05] tracking-tight">
                {big}
            </p>
            <p data-said className="mt-2 text-base leading-snug text-neutral-200">
                {said}
            </p>
            {door}
            <RealSize at={telling.at} size={telling.size} />
        </div>
    );
}

const BESIDE = 130; // pixels: wider than this it goes under the words
const RINGS = 2.27; // Saturn's, next to Saturn
/** Pixels to a real millimetre, about: browsers don't say, but phones and laptops don't vary much. */
function dotsToMm() {
    if (window.matchMedia("(pointer: coarse)").matches) return 6.2;
    return window.devicePixelRatio >= 2 ? 4.7 : 3.8;
}
/** The thing itself, as big as it would be, on the screen: beside the words, or if it's too wide for that, under them. */
function RealSize({ at, size, beside = false }: Pick<Telling, "at" | "size"> & { beside?: boolean }) {
    const [px, setPx] = useState(0);
    const w = at > 0 && at <= WORLDS.length ? WORLDS[at - 1] : null;
    const wide = w && w.name !== PROBE ? wideMm(w, size) : 0;
    useEffect(() => setPx(dotsToMm()), []);
    if (!w || !px || wide < 0.3 || wide > 62) return null;
    const shown = wide * px * (w.name === "Saturn" ? RINGS : 1);
    if (beside !== shown <= BESIDE) return null;
    return (
        <figure className={`flex flex-col items-center gap-1.5 text-center ${beside ? "float-right ml-3 pt-1" : "mt-3 max-w-full"}`} style={{ width: beside ? Math.max(96, shown) : undefined }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={w.name === "Earth" ? "/lightspeed/earth.webp" : `/sky/${w.name.toLowerCase()}.webp`} alt={`${w.name}, ${mm(wide)} wide`} className="object-cover" style={{ width: shown, height: w.name === "Saturn" ? shown * 0.62 : undefined }} />
            <figcaption className="text-[12px] leading-tight text-neutral-400">its real size, on your screen</figcaption>
        </figure>
    );
}

/** Which street that is, today. */
export function Door({ where }: { where: string | null }) {
    const box = useRef<HTMLParagraphElement>(null);
    useMotion(box, (el) => void gsap.from(el, { opacity: 0, x: -10, duration: 0.5, ease: "power2.out" }), where ?? "");
    if (!where) return null;
    return <p ref={box} className="mt-2 text-base font-medium leading-snug text-amber-100">Today it would be {where}.</p>;
}

const LINK = "h-10 rounded-lg border border-white/25 bg-black/50 px-3.5 text-sm transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
const [WALK_FROM, WALK_TO] = [30, 30_000]; // metres it makes sense to walk
/** Back into -180 to 180, for a spot pressed on another copy of the world. */
const lonIn = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** Lets the years run. */
export function Moving({ telling, map }: { telling: Telling; map: Pick<ReturnType<typeof useMap>, "setMoving"> }) {
    const { sun, size, at } = telling;
    const [on, setOn] = useState(false);
    const said = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        setOn(false);
        if (said.current) said.current.textContent = "Today";
    }, [sun, size, at]);
    const flip = () => {
        setOn(!on);
        map.setMoving(!on, (days) => said.current && (said.current.textContent = days > 1 ? `${sayDays(days)} from now` : "Today"));
    };
    return (
        <div className="flex items-center gap-3">
            <button type="button" aria-pressed={on} onClick={flip} className={on ? `${LINK} border-amber-200 bg-amber-200/15 text-amber-100` : LINK}>{on ? "Back to today" : "Set them moving"}</button>
            <span ref={said} className="text-sm tabular-nums text-neutral-300">Today</span>
        </div>
    );
}

/** Light, as slow as it would be here; and going there oneself. */
export function GoingThere({ telling, map }: { telling: Telling; map: Pick<ReturnType<typeof useMap>, "stands" | "sendLight"> }) {
    const { sun, size, at } = telling;
    const [on, setOn] = useState<{ s: number; there: boolean } | null>(null);
    useEffect(() => setOn(null), [sun, size, at]);
    if (at === 0) return null;
    const metres = toldOf(telling);
    const walk = map.stands && metres >= WALK_FROM && metres <= WALK_TO;
    const says = on?.there ? `There, after ${sayTime(on.s)}` : on ? `${sayTime(on.s)} on the way` : "Send light there";
    return (
        <div>
            <p className="text-[15px] leading-snug text-neutral-300">Sunlight takes {sayTime(lightTakes(metres, size))} to get there. At this size it goes {sayPace(size)}, {pace(size)}.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
                <button type="button" onClick={() => map.sendLight((s, there) => setOn({ s, there }))} disabled={!!on && !on.there} className={`${LINK} min-w-[11.5rem] tabular-nums`}>{says}</button>
                {walk && map.stands && <a href={`https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=${sun.lat},${lonIn(sun.lon)}&destination=${map.stands.lat.toFixed(6)},${lonIn(map.stands.lon).toFixed(6)}`} target="_blank" rel="noopener noreferrer" className={`${LINK} flex items-center`}>Walk there</a>}
            </div>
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
