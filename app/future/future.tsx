"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MOMENTS, calendar, momentAt, placeOf, sayYears, snapped, yearsAt } from "@/lib/future";
import { gsap, isCalm, riseWords, useEntrance, useMotion } from "@/lib/motion";
import { Scene } from "./scene";
import { StillAround, YourLine } from "./your-line";

// A slider from today to the last star, and what's there on the way.

const LAST = MOMENTS.length - 1;
const STAY_S = 5.2; // at each moment, playing
const GO_S = 1.5; // and from one to the next

/** The slider's place, moved by hand, by the arrows from moment to moment, or playing on its own. */
function useTime() {
    const [u, setU] = useState(0);
    const [playing, setPlaying] = useState(false);
    const years = useRef(0);
    const [at] = useState(() => ({ u: 0 }));
    const show = useCallback(() => {
        years.current = yearsAt(at.u);
        setU(at.u);
    }, [at]);
    const glide = useCallback((to: number, seconds: number) => {
        const land = () => {
            at.u = to; // (exactly: a tween's own last value is rounded)
            show();
        };
        return gsap.to(at, { u: to, duration: isCalm() ? 0 : seconds, ease: "sine.inOut", overwrite: true, onUpdate: show, onComplete: land });
    }, [at, show]);
    useEffect(() => {
        if (!playing) return;
        let wait: gsap.core.Tween | undefined;
        const on = () => {
            const i = momentAt(at.u);
            if (i >= LAST) return setPlaying(false);
            void glide(placeOf(i + 1), GO_S).then(() => (wait = gsap.delayedCall(STAY_S, on)));
        };
        on();
        return () => {
            wait?.kill();
            gsap.killTweensOf(at);
        };
    }, [playing, glide, at]);
    useEffect(() => () => gsap.killTweensOf(at), [at]);
    const hand = (v: number) => {
        setPlaying(false);
        gsap.killTweensOf(at);
        at.u = snapped(v);
        show();
    };
    const go = (by: number) => {
        setPlaying(false);
        const i = momentAt(at.u);
        // (back, from partway past one, goes to it first)
        const next = by < 0 && at.u - placeOf(i) > 0.004 ? i : i + by;
        glide(placeOf(Math.max(0, Math.min(LAST, next))), 0.9);
    };
    const home = () => {
        setPlaying(false);
        glide(0, 2.6);
    };
    return { u, years, playing, setPlaying, hand, go, home };
}

type Time = ReturnType<typeof useTime>;
const STEP: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

function Slider({ u, i, hand, go }: Pick<Time, "u" | "hand" | "go"> & { i: number }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, () => void gsap.from("[data-tick]", { scaleY: 0, duration: 0.5, ease: "back.out(3)", stagger: 0.04, delay: 0.7 }));
    // (each lights up as time gets to it)
    useMotion(box, () => void gsap.fromTo(`[data-tick="${i}"]`, { scaleY: 2.6 }, { scaleY: 1, duration: 0.9, ease: "elastic.out(1,0.4)" }), i);
    return (
        <div ref={box} data-enter className="relative">
            <div aria-hidden className="pointer-events-none absolute inset-x-[9px] top-1/2 flex -translate-y-1/2 justify-between">
                {MOMENTS.map((m, k) => (
                    <span key={m.years} data-tick={k} className={`h-2.5 w-px ${k <= i ? "bg-amber-200" : "bg-white/40"}`} />
                ))}
            </div>
            <input
                type="range"
                min={0}
                max={1}
                step={0.0005}
                value={u}
                onChange={(e) => hand(Number(e.target.value))}
                onKeyDown={(e) => {
                    if (!STEP[e.key]) return;
                    e.preventDefault();
                    go(STEP[e.key]);
                }}
                aria-label="How far ahead"
                aria-valuetext={`${sayYears(yearsAt(u))}. ${MOMENTS[i].what}`}
                className="future-range relative block w-full"
            />
        </div>
    );
}

function Buttons({ u, i, time }: { u: number; i: number; time: Time }) {
    const { playing, setPlaying, go, home } = time;
    const button = "h-10 rounded-lg border border-white/20 bg-black/55 px-4 text-sm text-white transition-colors hover:border-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-35";
    const run = playing ? "Pause" : "Let time run";
    return (
        <div data-enter className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => (i >= LAST ? home() : setPlaying(!playing))} className="h-10 min-w-[8.5rem] rounded-lg bg-amber-200 px-5 text-sm font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                {i >= LAST ? "Back to today" : run}
            </button>
            <button type="button" onClick={() => go(-1)} disabled={u < 0.001} className={button}>
                Back
            </button>
            <button type="button" onClick={() => go(1)} disabled={i >= LAST} className={button}>
                Next
            </button>
        </div>
    );
}

export function Future() {
    const time = useTime();
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const { u } = time;
    const [from, setFrom] = useState(2026);
    useEffect(() => {
        const d = new Date();
        setFrom(d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12);
    }, []);
    const i = momentAt(u);
    const y = yearsAt(u);
    return (
        <div ref={page} className="fixed inset-0 overflow-hidden bg-black text-white">
            <Scene years={time.years} />
            <div className="absolute inset-x-0 top-0 px-5 pt-6 [text-shadow:0_1px_10px_#000] md:px-8 lg:bottom-44 lg:flex lg:max-w-[36rem] lg:flex-col lg:pt-9">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="w-fit text-sm text-neutral-300 transition-colors hover:text-teal-200">
                    ← Miit Daga
                </a>
                <h1 data-enter="title" className="mt-3 text-base font-medium text-amber-100 lg:mt-4 lg:text-lg">This site, in the far future</h1>
                <div className="lg:my-auto">
                    <p data-enter className="mt-1 font-display text-[clamp(2.1rem,5vw,4.3rem)] font-bold leading-[1] tracking-tight tabular-nums [@media(max-height:760px)]:lg:text-[2.6rem]">{sayYears(y)}</p>
                    <p data-enter className="mt-1.5 min-h-[1.5em] text-sm text-neutral-400 lg:text-base">{calendar(y, from)}</p>
                    <div data-enter><YourLine years={y} /></div>
                    <div data-enter aria-live="polite" className="hidden lg:block">
                        <Words i={i} />
                    </div>
                </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 px-5 pb-6 md:px-8 lg:pb-8">
                <div data-enter className="mb-4 min-h-[9.6em] [text-shadow:0_1px_8px_#000] lg:hidden">
                    <Words i={i} />
                </div>
                <StillAround years={y} />
                <Slider u={u} i={i} hand={time.hand} go={time.go} />
                <Buttons u={u} i={i} time={time} />
            </div>
        </div>
    );
}

function Words({ i }: { i: number }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => void riseWords(el.children), i);
    return (
        <div key={i} ref={box}>
            <p className="text-[17px] leading-snug text-neutral-100 lg:mt-5 lg:text-xl lg:leading-snug [@media(max-height:760px)]:lg:mt-3 [@media(max-height:760px)]:lg:text-lg">{MOMENTS[i].what}</p>
            <p className="mt-3 text-[15px] leading-snug text-amber-100/90 lg:mt-4 lg:text-[17px]">
                <span className="text-neutral-400">This site: </span>
                {MOMENTS[i].site}
            </p>
        </div>
    );
}
