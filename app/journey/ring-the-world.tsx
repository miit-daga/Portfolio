"use client";
import { useEffect, useRef, useState } from "react";
import { gsap, isCalm, useMotion } from "@/lib/motion";
import { CITIES, flown, ringAll, shareOfLight } from "@/lib/ring";
import type { Leg, Spot } from "@/lib/trip";
import type { Globe, View } from "./globe";

// Fourteen cities rung at once, and their answers raced home over the globe, slowed down
// alike, so the order they come in is the order they really came in.

const RACE_S = 8; // for the slowest, there and back
const FAR = 3.5;
const HUES = [0xffc46b, 0x7dd3fc, 0x86efac, 0xf9a8d4, 0xc4b5fd];

type State = { at: "idle" } | { at: "ringing"; many: number } | { at: "racing" | "home"; legs: Leg[]; back: number };

/** All of them set off together; each is back when it was. The camera goes once round to see them. */
function race(globe: Globe, view: View, legs: Leg[], onBack: (many: number) => void) {
    globe.clear();
    globe.mark(legs[0].from, HUES[0]);
    const ways = legs.map((l, i) => globe.way(l.from, l.to, HUES[i % HUES.length]));
    legs.forEach((l, i) => globe.mark(l.to, HUES[i % HUES.length]));
    const slowest = legs[legs.length - 1].ms;
    if (isCalm()) {
        ways.forEach((w) => w.draw(1));
        onBack(legs.length);
        return null;
    }
    const [clock, turn] = [{ ms: 0 }, { a: Math.atan2(view.z, view.x), up: Math.atan2(view.y, Math.hypot(view.x, view.z)) }];
    const begin = turn.a;
    let back = 0;
    const on = () => {
        legs.forEach((l, i) => {
            const k = clock.ms / (l.ms / 2);
            ways[i].draw(Math.min(1, k));
            ways[i].pulse(k >= 2 ? null : k <= 1 ? k : 2 - k);
        });
        const now = legs.filter((l) => clock.ms >= l.ms - 1e-6).length;
        if (now !== back) onBack((back = now));
    };
    let put = [view.x, view.y, view.z];
    const look = () => {
        // (a hand on the globe has it from then on)
        if (view.x !== put[0] || view.y !== put[1] || view.z !== put[2]) return void gsap.killTweensOf(turn);
        const flat = Math.cos(turn.up);
        Object.assign(view, { x: Math.cos(turn.a) * flat, y: Math.sin(turn.up), z: Math.sin(turn.a) * flat });
        put = [view.x, view.y, view.z];
    };
    const film = gsap.timeline();
    film.to(view, { far: FAR, duration: 1.2, ease: "power2.inOut" });
    film.to(clock, { ms: slowest, duration: RACE_S, ease: "none", onUpdate: on, onComplete: on }, 0.5);
    film.to(turn, { a: begin + Math.PI * 2, duration: RACE_S + 1.5, ease: "sine.inOut", onUpdate: look }, 0.3);
    film.to(turn, { up: Math.atan(0.28), duration: 1.6, ease: "power2.inOut" }, 0.3);
    return film;
}

function Row({ leg, slowest }: { leg: Leg; slowest: number }) {
    const box = useRef<HTMLLIElement>(null);
    useMotion(box, (el) => {
        gsap.from(el, { opacity: 0, x: -18, duration: 0.4, ease: "power2.out" });
        gsap.from("[data-bar]", { scaleX: 0, duration: 0.7, ease: "power3.out" });
    });
    return (
        <li ref={box} className="grid grid-cols-[6.2rem_1fr_3.6rem] items-center gap-3 text-[15px]">
            <span className="truncate text-neutral-100">{leg.to.name}</span>
            <span className="relative h-1.5 rounded-full bg-white/10">
                <span data-bar className="absolute inset-y-0 left-0 origin-left rounded-full bg-amber-200" style={{ width: `${(leg.ms / slowest) * 100}%` }} />
                <span className="absolute -inset-y-1 w-0.5 bg-sky-300" style={{ left: `${Math.min(100, (leg.light / slowest) * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums text-neutral-200">{Math.round(leg.ms)} ms</span>
        </li>
    );
}

const BUTTON = "h-11 rounded-lg border border-white/30 bg-black/60 px-5 text-[15px] font-medium transition-colors hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60";

export function RingTheWorld({ you, globe, view }: { you: Spot; globe: Globe | null | undefined; view: View }) {
    const [state, setState] = useState<State>({ at: "idle" });
    const film = useRef<gsap.core.Timeline | null>(null);
    const here = useRef(true);
    const section = useRef<HTMLElement>(null);
    useEffect(() => {
        here.current = true;
        return () => {
            here.current = false;
            film.current?.kill();
        };
    }, []);
    const ring = async () => {
        setState({ at: "ringing", many: 0 });
        const legs = await ringAll(you, (many) => here.current && setState({ at: "ringing", many }));
        if (!here.current) return;
        if (!legs.length) return setState({ at: "home", legs, back: 0 });
        // (on a phone the globe is up at the top: there to watch, and back here to read)
        const narrow = window.innerWidth < 1024 && !isCalm();
        if (narrow && globe) window.scrollTo({ top: 0, behavior: "smooth" });
        const onBack = (back: number) => {
            const home = back === legs.length;
            setState({ at: home ? "home" : "racing", legs, back });
            if (home && narrow) section.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        };
        if (!globe) return onBack(legs.length);
        setState({ at: "racing", legs, back: 0 });
        film.current?.kill();
        film.current = race(globe, view, legs, onBack);
    };
    const going = state.at === "ringing" || state.at === "racing";
    const legs = state.at === "racing" || state.at === "home" ? state.legs : [];
    const last = legs[legs.length - 1];
    return (
        <section ref={section} className="scroll-mt-6 border-t border-white/15 pt-6">
            <h2 className="font-display text-2xl font-bold tracking-tight">Now ring the whole world</h2>
            <p className="mt-1.5 text-base leading-snug text-neutral-200">Your browser calls {CITIES.length} cities at once and waits for each to answer. Then you see them race home, slowed down alike.</p>
            <button type="button" onClick={() => void ring()} disabled={going} className={`${BUTTON} mt-3`}>
                {state.at === "ringing" ? `${state.many} of ${CITIES.length} have answered` : state.at === "racing" ? "Watch them come home" : state.at === "home" ? "Ring them again" : "Ring them"}
            </button>
            {(state.at === "racing" || state.at === "home") && (
                <ol aria-live="polite" className="mt-4 space-y-2.5">
                    {legs.slice(0, state.back).map((l) => <Row key={l.to.name} leg={l} slowest={last.ms} />)}
                </ol>
            )}
            {state.at === "home" && last && (
                <p className="mt-4 text-base leading-snug text-neutral-200">
                    {last.to.name} was last, there and back in {Math.round(last.ms)} ms. An airliner gets {flown(last.ms)} in that time. The blue marks are the quickest light could do it in a straight cable: {last.to.name} managed {shareOfLight(last)}% of that.
                </p>
            )}
            {state.at === "home" && !last && <p className="mt-4 text-base text-neutral-200">Nobody answered. Something between you and them may be blocking the calls.</p>}
        </section>
    );
}
