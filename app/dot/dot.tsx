"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { onBeat } from "@/lib/calm";
import { asIndia, dotWidth, measure, sayWidth, stopsFor, viewAt, type Stop } from "@/lib/dot";
import { gsap, isCalm, riseWords, useEntrance } from "@/lib/motion";
import { makeScene, type Colour } from "./scene";
import { useDive } from "./use-dive";

// Into one dot of the visitor's own screen: what's on it, what it's made of, and what
// that's made of, as far down as anyone knows.

const NEAR = 0.42; // of a step either side of a stop, while its words are up
const HAIR_AT = 2;
const smooth = (from: number, to: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
};

/** Draws it, for as long as it's there, and keeps the measure under it right. */
function useScene(stops: Stop[], dot: number, { at, moving }: Pick<ReturnType<typeof useDive>, "at" | "moving">, colour: RefObject<Colour>, onStop: (i: number) => void) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const bar = useRef<HTMLDivElement>(null);
    const latest = useRef(onStop);
    latest.current = onStop;
    useEffect(() => {
        const scene = canvas.current && makeScene(canvas.current);
        if (!scene) return;
        let due = -1;
        const step = (now: number) => {
            const view = viewAt(stops, at.u);
            const hair = isCalm() ? Number(at.u > HAIR_AT - 0.4) : smooth(HAIR_AT - 0.75, HAIR_AT - 0.12, at.u);
            const f = scene.draw({ view, dot, colour: colour.current, hair, seconds: isCalm() ? 20 : now / 1000 });
            const long = measure(view);
            if (bar.current) {
                bar.current.style.width = `${long * f.k}px`;
                bar.current.dataset.long = sayWidth(long);
            }
            const i = Math.round(at.u);
            const next = Math.abs(at.u - i) < NEAR ? i : -1;
            if (next !== due) latest.current(next);
            due = next;
        };
        return onBeat(step, () => moving.current || scene.fresh() || !!document.querySelector("[data-falling]"));
    }, [stops, dot, at, moving, colour]);
    return { canvas, bar };
}

/** Puts one stop's words up, and takes the last one's down. */
function useWords() {
    const list = useRef<HTMLOListElement>(null);
    const up = useRef(-1);
    const show = (i: number) => {
        const all = list.current?.children;
        if (!all || up.current === i) return;
        const [was, now, lively] = [all[up.current], all[i], isCalm() ? 0 : 1];
        if (was) gsap.to(was, { autoAlpha: 0, y: -26 * lively, duration: 0.26 * lively, ease: "power2.in", overwrite: true });
        if (now) gsap.fromTo(now, { autoAlpha: 0, y: 30 * lively }, { autoAlpha: 1, y: 0, duration: 0.5 * lively, delay: was ? 0.1 * lively : 0, ease: "power3.out", overwrite: true });
        const name = now?.querySelector("[data-name]");
        if (name && lively) riseWords(name, { each: 0.05, delay: 0.12 });
        up.current = i;
    };
    return { list, show };
}

const LAMPS = ["Red", "Green", "Blue"] as const;
/** The three lamps, to be turned up and down. */
function Mixer({ colour, onMix }: { colour: Colour; onMix: (c: Colour) => void }) {
    return (
        <div className="pointer-events-auto mt-4 max-w-xs space-y-2">
            {LAMPS.map((name, i) => (
                <label key={name} className="flex items-center gap-3 text-[15px]">
                    <span className="w-14">{name}</span>
                    <input type="range" min={0} max={1} step={0.01} value={colour[i]} onChange={(e) => onMix(colour.map((v, k) => (k === i ? Number(e.target.value) : v)) as Colour)} className="future-range w-full" />
                </label>
            ))}
            <p className="flex items-center gap-3 pt-1 text-[15px]">
                <span aria-hidden className="h-7 w-14 rounded-md ring-1 ring-white/40" style={{ background: `rgb(${colour.map((v) => Math.round(v * 255)).join(",")})` }} />
                and from where you are, that&apos;s this
            </p>
        </div>
    );
}

function Card({ first, children }: { first?: boolean; children: ReactNode }) {
    return <li className={`absolute inset-x-0 bottom-0 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 ${first ? "" : "invisible"}`}><div>{children}</div></li>;
}
const NAME = "font-display text-[clamp(1.9rem,3.8vw,3.2rem)] font-bold leading-[1.02] tracking-tight";
const SAYS = "mt-3 max-w-md text-[17px] leading-snug text-neutral-100";
const MAIN = "pointer-events-auto mt-5 rounded-lg bg-white px-5 py-3 font-semibold text-black transition-colors hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** The one dot it all goes on in, ringed. */
function TheDot() {
    const ring = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (isCalm()) return;
        const beat = gsap.fromTo(ring.current, { scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.5, ease: "power2.out", repeat: -1, repeatDelay: 1.4 });
        return () => void beat.kill();
    }, []);
    return <span ref={ring} aria-hidden className="absolute left-1/2 top-[36%] -ml-5 -mt-5 h-10 w-10 rounded-full border-2 border-black/80 lg:left-[64%] lg:top-1/2" />;
}

export function InsideADot() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const [dot, setDot] = useState(1e-4);
    useEffect(() => setDot(dotWidth(window.devicePixelRatio, window.matchMedia("(pointer: coarse)").matches)), []);
    const stops = useMemo(() => stopsFor(dot), [dot]);
    const [colour, setColour] = useState<Colour>([1, 1, 1]);
    const lit = useRef<Colour>(colour);
    lit.current = colour;
    const dive = useDive(stops.length - 1);
    const { falling, go, stop } = dive;
    const { list, show } = useWords();
    const [on, setOn] = useState(0);
    const { canvas, bar } = useScene(stops, dot, dive, lit, (i) => {
        show(i);
        setOn(i);
    });
    const mix = (c: Colour) => setColour(c);
    return (
        <div ref={page} data-way data-falling={falling || undefined} style={{ height: `${(stops.length - 1) * 115 + 100}vh` }} className="relative bg-black text-white">
            <div className="fixed inset-0 overflow-hidden">
                <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.92),rgba(0,0,0,0.72)_36%,transparent_60%)] lg:bg-[linear-gradient(90deg,rgba(0,0,0,0.9),rgba(0,0,0,0.7)_30%,transparent_50%)]" />
                {on === 0 && <TheDot />}
                <div className="pointer-events-none absolute inset-0 mx-auto flex max-w-[96rem] flex-col justify-between px-5 py-6 md:px-8 lg:py-9">
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="pointer-events-auto self-start rounded-md bg-black/70 px-2 py-1 text-sm text-neutral-100 transition-colors hover:text-white">← Miit Daga</a>
                    <ol ref={list} aria-live="polite" className="relative min-h-[17rem] lg:absolute lg:inset-y-0 lg:w-[27rem]">
                        <Card first>
                            <h1 data-enter="title" className="font-display text-[clamp(2.3rem,4.8vw,4rem)] font-bold leading-[0.97] tracking-tight">Inside one dot of your screen</h1>
                            <p data-enter className={SAYS}>The ringed spot is one of the millions of dots this page is made of, about {sayWidth(dot)} wide. Scroll to go in, as far as anyone has ever got.</p>
                            <button data-enter type="button" onClick={go} className={MAIN}>Fall in</button>
                        </Card>
                        {stops.slice(1).map((s, i) => (
                            <Card key={s.name}>
                                <p className="mb-1.5 text-base text-sky-200">{s.name === "Nothing" ? "still inside the atom" : `${sayWidth(s.wide)} wide`}</p>
                                <h2 data-name className={NAME}>{s.name}</h2>
                                <p className={SAYS}>{s.says}</p>
                                {i === 0 ? <Mixer colour={colour} onMix={mix} /> : s.name !== "Nothing" && <p className="mt-3 max-w-md text-[15px] leading-snug text-sky-100">If the dot were as wide as India, this would be {asIndia(s.wide, dot)} across.</p>}
                                {i === stops.length - 2 && <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className={MAIN}>Back out</button>}
                            </Card>
                        ))}
                    </ol>
                </div>
                <div className="pointer-events-none absolute right-5 top-5 rounded-md bg-black/75 px-3 pb-8 pt-3 md:right-8 lg:bottom-9 lg:top-auto lg:pb-3 lg:pt-9">
                    <div ref={bar} data-long="" className="ml-auto h-2 border-x-2 border-b-2 border-white after:absolute after:right-0 after:top-3 after:whitespace-nowrap after:text-sm after:tabular-nums after:content-[attr(data-long)] lg:after:bottom-4 lg:after:top-auto" />
                </div>
                {/* (stopped on the way, it can go on from there) */}
                {(falling || (on !== 0 && on !== stops.length - 1)) && (
                    <button type="button" onClick={falling ? stop : go} className="absolute left-5 top-[4.6rem] rounded-lg border border-white/40 bg-black/70 px-4 py-2 text-sm font-medium transition-colors hover:border-white lg:bottom-6 lg:left-1/2 lg:top-auto lg:-translate-x-1/2 lg:px-5 lg:py-2.5">{falling ? "Stop here" : "Carry on falling"}</button>
                )}
            </div>
        </div>
    );
}
