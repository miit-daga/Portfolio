"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MOMENTS, calendar, momentAt, placeOf, sayYears, snapped, yearsAt } from "@/lib/future";
import { Scene } from "./scene";

// A slider from today to the last star, and what's there on the way.

const LAST = MOMENTS.length - 1;
const STAY_MS = 5200; // at each moment, playing
const GO_MS = 1500; // and from one to the next
const ease = (t: number) => t * t * (3 - 2 * t);

/** The slider's place, moved by hand, by the arrows from moment to moment, or playing on its own. */
function useTime() {
    const [u, setU] = useState(0);
    const [playing, setPlaying] = useState(false);
    const years = useRef(0);
    const at = useRef(0);
    const raf = useRef(0);
    const put = useCallback((v: number) => {
        at.current = v;
        years.current = yearsAt(v);
        setU(v);
    }, []);
    const glide = useCallback(
        (to: number, ms = GO_MS, then?: () => void) => {
            cancelAnimationFrame(raf.current);
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                put(to);
                return then?.();
            }
            const [from, t0] = [at.current, performance.now()];
            const step = (now: number) => {
                const t = Math.min(1, (now - t0) / ms);
                put(from + (to - from) * ease(t));
                if (t < 1) raf.current = requestAnimationFrame(step);
                else then?.();
            };
            raf.current = requestAnimationFrame(step);
        },
        [put],
    );
    useEffect(() => {
        if (!playing) return;
        let timer = 0;
        const on = () => {
            const i = momentAt(at.current);
            if (i >= LAST) return setPlaying(false);
            glide(placeOf(i + 1), GO_MS, () => (timer = window.setTimeout(on, STAY_MS)));
        };
        on();
        return () => {
            window.clearTimeout(timer);
            cancelAnimationFrame(raf.current);
        };
    }, [playing, glide]);
    useEffect(() => () => cancelAnimationFrame(raf.current), []);
    const hand = (v: number) => {
        setPlaying(false);
        cancelAnimationFrame(raf.current);
        put(snapped(v));
    };
    const go = (by: number) => {
        setPlaying(false);
        const i = momentAt(at.current);
        // (back, from partway past one, goes to it first)
        const next = by < 0 && at.current - placeOf(i) > 0.004 ? i : i + by;
        glide(placeOf(Math.max(0, Math.min(LAST, next))), 900);
    };
    return { u, years, playing, setPlaying, hand, go, home: () => (setPlaying(false), glide(0, 2600)) };
}

type Time = ReturnType<typeof useTime>;
const STEP: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

function Slider({ u, i, hand, go }: Pick<Time, "u" | "hand" | "go"> & { i: number }) {
    return (
        <div className="relative">
            <div aria-hidden className="pointer-events-none absolute inset-x-[9px] top-1/2 flex -translate-y-1/2 justify-between">
                {MOMENTS.map((m, k) => (
                    <span key={m.years} className={`h-2.5 w-px ${k <= i ? "bg-amber-200" : "bg-white/40"}`} />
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
        <div className="mt-3 flex flex-wrap items-center gap-2">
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
    const { u } = time;
    const [from, setFrom] = useState(2026);
    useEffect(() => {
        const d = new Date();
        setFrom(d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12);
    }, []);
    const i = momentAt(u);
    const y = yearsAt(u);
    return (
        <div className="fixed inset-0 overflow-hidden bg-black text-white">
            <Scene years={time.years} />
            <div className="absolute inset-x-0 top-0 px-5 pt-6 [text-shadow:0_1px_10px_#000] md:px-8 lg:bottom-32 lg:flex lg:max-w-[36rem] lg:flex-col lg:pt-9">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="w-fit text-sm text-neutral-300 transition-colors hover:text-teal-200">
                    ← Miit Daga
                </a>
                <h1 className="mt-3 text-base font-medium text-amber-100 lg:mt-4 lg:text-lg">This site, in the far future</h1>
                <div className="lg:my-auto">
                    <p className="mt-1 font-display text-[clamp(2.1rem,5vw,4.3rem)] font-bold leading-[1] tracking-tight tabular-nums">{sayYears(y)}</p>
                    <p className="mt-1.5 min-h-[1.5em] text-sm text-neutral-400 lg:text-base">{calendar(y, from)}</p>
                    <div aria-live="polite" className="hidden lg:block">
                        <Words i={i} />
                    </div>
                </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 px-5 pb-6 md:px-8 lg:pb-8">
                <div className="mb-4 min-h-[11.5em] [text-shadow:0_1px_8px_#000] lg:hidden">
                    <Words i={i} />
                </div>
                <Slider u={u} i={i} hand={time.hand} go={time.go} />
                <Buttons u={u} i={i} time={time} />
            </div>
        </div>
    );
}

function Words({ i }: { i: number }) {
    return (
        <div key={i} className="animate-[future-in_0.6s_ease-out] motion-reduce:animate-none">
            <p className="text-[17px] leading-snug text-neutral-100 lg:mt-5 lg:text-xl lg:leading-snug">{MOMENTS[i].what}</p>
            <p className="mt-3 text-[15px] leading-snug text-amber-100/90 lg:mt-4 lg:text-[17px]">
                <span className="text-neutral-400">This site: </span>
                {MOMENTS[i].site}
            </p>
        </div>
    );
}
