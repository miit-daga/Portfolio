"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { gsap, isCalm, useEntrance } from "@/lib/motion";
import { standBack, type Leg } from "@/lib/trip";
import type { Globe, View } from "./globe";
import { FarPart, KeptPart, NearPart } from "./legs";
import { measure, type Trip } from "./measure";
import { RingTheWorld } from "./ring-the-world";

// How this page got here: measured, then shown over the Earth as it is just now, slowed
// down enough to see.

const AMBER = 0xffc46b;
const SKY = 0x7dd3fc;
const LONGEST_S = 7; // what the longest trip is slowed down to
const START: View = { x: 0.3, y: 0.35, z: -1, far: 4.6 };

const viewOf = (leg: Leg): View => {
    const { at, far } = standBack(leg.from, leg.to);
    return { x: at[0], y: at[1], z: at[2], far };
};

/** Turned by hand, sideways or up and down. Returns its undo. */
function takeHold(el: HTMLElement, view: View) {
    let was: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
        was = { x: e.clientX, y: e.clientY };
        el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        if (!was) return;
        gsap.killTweensOf(view);
        const flat = Math.hypot(view.x, view.z);
        const [a, up] = [Math.atan2(view.z, view.x) + (e.clientX - was.x) * 0.0045 * view.far * 0.4, Math.atan2(view.y, flat) + (e.clientY - was.y) * 0.0035];
        const tilt = Math.max(-1.35, Math.min(1.35, up));
        Object.assign(view, { x: Math.cos(a) * Math.cos(tilt), y: Math.sin(tilt), z: Math.sin(a) * Math.cos(tilt) });
        was = { x: e.clientX, y: e.clientY };
    };
    const over = () => (was = null);
    const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", over], ["pointercancel", over]] as [string, EventListener][];
    heard.forEach(([n, f]) => el.addEventListener(n, f));
    return () => heard.forEach(([n, f]) => el.removeEventListener(n, f));
}

/** The Earth, for as long as the page is open; null where it can't be drawn. */
function useGlobe() {
    const box = useRef<HTMLDivElement>(null);
    const [globe, setGlobe] = useState<Globe | null | undefined>(undefined);
    const [view] = useState<View>(() => ({ ...START }));
    useEffect(() => {
        const el = box.current;
        if (!el) return;
        let made: Globe | null = null;
        let gone = false;
        let busy = true; // (it's drawn at every frame while there's something new in it, and looked in on otherwise)
        let leave: (() => void) | null = null;
        const letGo = takeHold(el, view);
        void import("./globe")
            .then(({ makeGlobe }) => {
                if (gone) return;
                made = makeGlobe(el);
                setGlobe(made);
                leave = onBeat(() => void (busy = made?.paint(view) ?? false), () => busy);
            })
            .catch(() => setGlobe(null));
        return () => {
            gone = true;
            letGo();
            leave?.();
            gsap.killTweensOf(view);
            made?.dispose();
        };
    }, [view]);
    return { box, globe, view };
}

/** The clock on a trip as it's shown. */
type Clock = (text: string) => void;

/** One trip over the globe: the camera goes to where both ends show, and a pulse goes there and back. */
function legFilm(globe: Globe, view: View, leg: Leg, { slow, colour, clock }: { slow: number; colour: number; clock: Clock }) {
    const way = globe.way(leg.from, leg.to, colour);
    const run = { k: 0 };
    const seconds = Math.max(1, (leg.ms / 1000) * slow);
    return gsap
        .timeline()
        .to(view, { ...viewOf(leg), duration: 2.4, ease: "power2.inOut" })
        .add(() => globe.mark(leg.to, colour), "-=0.4")
        .to(run, {
            k: 2,
            duration: seconds,
            ease: "none",
            onUpdate() {
                const k = run.k <= 1 ? run.k : 2 - run.k;
                way.draw(Math.min(1, run.k));
                way.pulse(k);
                clock(`${((run.k / 2) * leg.ms).toFixed(0)} ms`);
            },
        })
        .add(() => {
            way.pulse(null);
            clock("");
        });
}

function useShowing(trip: Trip | null, { globe, view }: Pick<ReturnType<typeof useGlobe>, "globe" | "view">) {
    const [shown, setShown] = useState(0); // how many parts of the story
    const clock = useRef<HTMLParagraphElement>(null);
    const slow = trip ? Math.round((LONGEST_S * 1000) / Math.max(trip.far?.ms ?? 0, trip.near?.ms ?? 0, 60)) : 0;
    useEffect(() => {
        if (!trip || globe === undefined) return;
        const last = trip.far ?? trip.near;
        if (!globe || !last) return setShown(3);
        globe.clear();
        globe.mark(trip.you, AMBER);
        if (isCalm()) {
            Object.assign(view, viewOf(last));
            for (const [leg, colour] of [[trip.near, AMBER], [trip.far, SKY]] as const) if (leg) globe.way(leg.from, leg.to, colour).draw(1);
            return setShown(3);
        }
        const tell: Clock = (text) => {
            if (clock.current) clock.current.textContent = text;
        };
        const film = gsap.timeline({ delay: 0.4 });
        if (trip.near) film.add(legFilm(globe, view, trip.near, { slow, colour: AMBER, clock: tell }));
        film.add(() => setShown(1)).add(() => setShown(2), "+=1.6");
        if (trip.far) film.add(legFilm(globe, view, trip.far, { slow, colour: SKY, clock: tell }), "+=1.4");
        film.add(() => setShown(3));
        return () => void film.kill();
    }, [trip, globe, view, slow]);
    return { shown, clock, slow, hide: useCallback(() => setShown(0), []) };
}

export function Journey() {
    const page = useRef<HTMLDivElement>(null);
    const [trip, setTrip] = useState<Trip | null>(null);
    const [down, setDown] = useState(false);
    const { box, globe, view } = useGlobe();
    const { shown, clock, slow, hide } = useShowing(trip, { globe, view });
    useEntrance(page);
    const go = useCallback(() => {
        hide();
        setTrip(null);
        setDown(false);
        measure().then(setTrip, () => setDown(true));
    }, [hide]);
    useEffect(go, [go]);
    const done = shown === 3;
    return (
        <div ref={page} className="relative min-h-dvh bg-black text-white">
            <div data-enter className="absolute inset-x-0 top-0 h-[52dvh] lg:fixed lg:h-dvh">
                <div ref={box} aria-hidden className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing" />
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent via-30% to-black lg:bg-gradient-to-r lg:from-black/90 lg:via-black/40 lg:via-35% lg:to-transparent lg:to-60%" />
                <div aria-hidden className="absolute bottom-3 right-5 text-right lg:bottom-9 lg:right-9">
                    <p ref={clock} className="font-display text-4xl font-bold tabular-nums lg:text-6xl" />
                    {trip && !done && slow > 0 && <p className="text-[13px] text-neutral-300">slowed down {slow} times</p>}
                </div>
            </div>
            <div className="pointer-events-none relative max-w-lg px-5 pb-20 pt-6 md:px-8 lg:min-h-dvh lg:pt-9 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-teal-200">
                    ← Miit Daga
                </a>
                <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.2rem,4.6vw,3.7rem)] font-bold leading-[0.98] tracking-tight [text-shadow:0_1px_14px_#000]">
                    How this page reached you
                </h1>
                <div className="mt-[34dvh] space-y-7 lg:mt-7">
                    <p data-enter role="status" className="text-base leading-snug text-neutral-300 lg:text-lg">
                        {down ? "The line went quiet, so there's nothing to show. Try it again in a moment." : trip ? "Measured just now, by your browser, and shown over the Earth as it is this minute." : "Sending a few small errands out, and timing them."}
                    </p>
                    {trip?.near && shown > 0 && <NearPart leg={trip.near} />}
                    {trip?.near && shown > 1 && <KeptPart place={trip.near.to.name} page={trip.page} />}
                    {trip?.far && done && <FarPart leg={trip.far} />}
                    {trip && done && <RingTheWorld you={trip.you} globe={globe} view={view} />}
                    {(done || down) && (
                        <button type="button" onClick={go} className="h-11 rounded-lg bg-amber-200 px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            Measure it again
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
