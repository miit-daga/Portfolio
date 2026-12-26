"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { TownField, type Town } from "@/components/ui/town-field";
import type { SolarNow } from "@/app/api/solar-system/route";
import { KOLKATA, guessPlace } from "@/lib/guess-place";
import { gsap, useEntrance } from "@/lib/motion";
import { SIZES, type LatLon } from "@/lib/neighbourhood";
import { Door, GoingThere, LAST, Moving, SizeChoice, Story } from "./story";
import { useMap } from "./use-map";

// The solar system laid out to scale over the visitor's own town, or any other, from a
// football of a Sun out to the next star.

const STAY_S = 5;

async function ask<T>(url: string): Promise<T> {
    const r = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json();
}

/** Where the Sun has been put, as it's said on the page. */
type Over = { name: string; how: "home" | "guess" | "town" | "spot" };
const OVER: Record<Over["how"], { at: (name: string) => string; more: string }> = {
    home: { at: (name) => `in the middle of ${name}`, more: "That's where I live. It works for any town." },
    guess: { at: (name) => `in the middle of ${name}`, more: "That's about where you are. It works for any town." },
    town: { at: (name) => `in the middle of ${name}`, more: "" },
    spot: { at: () => "on the spot you pressed", more: "" },
};

/** Where the visitor is, about, and where the planets are today. */
function useHere() {
    const [sun, setSun] = useState<LatLon>(KOLKATA);
    const [over, setOver] = useState<Over>({ name: "Kolkata", how: "home" });
    const [angles, setAngles] = useState<Record<string, number>>({});
    useEffect(() => {
        void guessPlace().then((p) => {
            if (!p.theirs) return;
            setSun({ lat: p.lat, lon: p.lon });
            setOver({ name: p.name, how: "guess" });
        });
        ask<SolarNow>("/api/solar-system").then((n) => setAngles(Object.fromEntries(n.planets.map((p) => [p.name, p.lon]))), () => {});
    }, []);
    return { sun, setSun, over, setOver, angles };
}

/** Which one is told of; walked out to, one after another, if it's let. */
function useWalk() {
    const [at, setAt] = useState(0);
    const [walking, setWalking] = useState(false);
    useEffect(() => {
        if (!walking) return;
        if (at >= LAST) return setWalking(false);
        const next = gsap.delayedCall(at ? STAY_S : 0.1, () => setAt(at + 1));
        return () => void next.kill();
    }, [walking, at]);
    const go = (to: number) => {
        setWalking(false);
        setAt(Math.max(0, Math.min(LAST, to)));
    };
    const walk = () => {
        if (at >= LAST) setAt(0);
        setWalking(!walking);
    };
    return { at, walking, go, walk };
}

const SMALL = "h-11 rounded-lg border border-white/25 bg-black/50 px-4 text-[15px] transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-35";

function Steps({ at, walking, go, walk }: ReturnType<typeof useWalk>) {
    return (
        <div className="mt-4 flex gap-2">
            <button type="button" onClick={walk} className="h-11 min-w-[8.5rem] rounded-lg bg-amber-200 px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                {walking ? "Stop here" : at >= LAST ? "Start again" : "Walk outward"}
            </button>
            <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className={SMALL}>
                Back
            </button>
            <button type="button" onClick={() => go(at + 1)} disabled={at === LAST} className={SMALL}>
                Next
            </button>
        </div>
    );
}

export function Neighbourhood() {
    const page = useRef<HTMLDivElement>(null);
    const { sun, setSun, over, setOver, angles } = useHere();
    const [size, setSize] = useState(SIZES[1]);
    const [town, setTown] = useState<Town | null>(null);
    const { at, walking, go, walk } = useWalk();
    const put = useCallback((p: LatLon) => {
        setSun(p);
        setOver({ name: "the spot you pressed", how: "spot" });
    }, [setSun, setOver]);
    const map = useMap({ sun, size, at }, angles, put);
    useEntrance(page);
    const pick = (t: Town | null) => {
        setTown(t);
        if (!t) return;
        setSun({ lat: t.lat, lon: t.lon });
        setOver({ name: t.name.split(",")[0], how: "town" });
    };
    return (
        <div ref={page} className="relative min-h-dvh bg-[#0a0d12] text-white">
            <div data-enter className="absolute inset-x-0 top-0 h-[54dvh] lg:fixed lg:h-dvh">
                <canvas ref={map.under} aria-hidden className="absolute inset-0 h-full w-full" />
                <canvas ref={map.over} role="img" aria-label={`A map of ${over.name}, with the planets' ways round the Sun over it`} className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing" />
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0a0d12]/80 via-transparent via-35% to-[#0a0d12] to-100% lg:bg-gradient-to-r lg:from-[#0a0d12] lg:via-[#0a0d12]/70 lg:via-30% lg:to-transparent lg:to-50%" />
                <p className="absolute right-3 top-4 max-w-[10.5rem] rounded bg-black/60 px-1.5 py-0.5 text-right text-[11px] leading-snug text-neutral-400 lg:bottom-2 lg:top-auto lg:max-w-none [&_a:hover]:text-white">
                    <a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
                </p>
            </div>
            {/* (beside the map the words scroll by themselves, and nothing done to them reaches it) */}
            <div data-words className="pointer-events-none relative max-w-[27rem] px-5 pb-16 pt-6 [scrollbar-color:rgba(255,255,255,0.25)_transparent] [scrollbar-width:thin] md:px-8 lg:pointer-events-auto lg:h-dvh lg:overflow-y-auto lg:overscroll-contain lg:pb-10 lg:pt-9 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-teal-200">
                    ← Miit Daga
                </a>
                <h1 data-enter="title" className="mt-4 font-display text-[clamp(2rem,3.7vw,3rem)] font-bold leading-[1] tracking-tight [text-shadow:0_1px_14px_#0a0d12]">
                    The solar system in your neighbourhood
                </h1>
                <div className="mt-[36dvh] space-y-5 lg:mt-4">
                    <p data-enter role="status" className="text-base leading-snug text-neutral-100">
                        If the Sun were {size.name}, {OVER[over.how].at(over.name)}, this is how far away each planet would be, and how small. <span className="text-neutral-400">{OVER[over.how].more}</span>
                    </p>
                    <div data-enter>
                        <Story sun={sun} size={size} at={at} door={<Door where={map.door} />} />
                        <Steps {...{ at, walking, go, walk }} />
                    </div>
                    <Moving telling={{ sun, size, at }} map={map} />
                    <GoingThere telling={{ sun, size, at }} map={map} />
                    <div data-enter>
                        <SizeChoice size={size} sizes={SIZES} onSize={setSize} />
                    </div>
                    <div data-enter>
                        <TownField label="Lay it out over another town" town={town} onPick={pick} />
                        <p className="mt-2 text-[13px] leading-snug text-neutral-400">Or press anywhere on the map, like your own house, to put the Sun there. The planets are drawn far too big, or you couldn&apos;t see them.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
