"use client";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { TownField, type Town } from "@/components/ui/town-field";
import { onBeat } from "@/lib/calm";
import { KOLKATA, guessPlace, type Guess } from "@/lib/guess-place";
import { gsap, isCalm, useEntrance } from "@/lib/motion";
import { STOPS, eyeAt, kmAt, overTown, type Stop } from "@/lib/up";
import { useWords } from "@/lib/use-words";
import { Passing, StationNow, type PassingHand } from "./passing";
import { Readings, sayHeight, type ReadingsHand } from "./readings";
import { useAscent } from "./use-ascent";
import { makeView } from "./view";

// Straight up from the visitor's own town, over its real streets, through the air and out
// of it, as far as the Moon.

const LAST = STOPS.length; // the picture at the end is one more
const NEAR = 0.44; // of a stop either side of one, while its words are up
const STATION_KM = 420;
const STILL_BEATS = 5;
const PIN_TO_KM = 60_000; // the town's name is on it till it's too small to have one

type Hands = { readings: RefObject<ReadingsHand | null>; passing: RefObject<PassingHand | null>; pin: RefObject<HTMLDivElement | null>; end: RefObject<HTMLDivElement | null> };
/** The view and all that goes with the height; `onStop` hears which words are due. */
function useStage(from: Guess | null, at: { u: number }, { readings, passing, pin, end }: Hands, onStop: (i: number) => void) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const view = useRef<ReturnType<typeof makeView>>(null);
    const latest = useRef(onStop);
    latest.current = onStop;
    useEffect(() => {
        view.current ??= canvas.current && makeView(canvas.current);
        // (nothing's fetched till it's known which town)
        if (from) view.current?.go(from);
        return () => view.current?.stop();
    }, [from]);
    useEffect(() => {
        let due = -2;
        let [was, beats] = [-1, 0];
        const t0 = performance.now();
        const step = (now: number) => {
            const km = kmAt(at.u);
            // (at the very end the real picture's in front of it)
            const out = Math.max(0, Math.min(1, (at.u - (LAST - 1) - 0.25) / 0.5));
            // (hanging still, only the clouds move, and slowly)
            const still = at.u === was && !view.current?.moving(now);
            was = at.u;
            if (out < 1 && (!still || beats++ % STILL_BEATS === 0)) view.current?.paint({ km, seconds: isCalm() ? 20 : 20 + (now - t0) / 1000, now });
            readings.current?.show(km);
            passing.current?.show(at.u);
            if (end.current) {
                end.current.style.opacity = String(out);
                end.current.style.visibility = out ? "visible" : "hidden";
            }
            const y = overTown(eyeAt(km), 0);
            if (pin.current && y !== null) {
                pin.current.style.transform = `translateY(${((-y * window.innerHeight) / 2).toFixed(1)}px)`;
                pin.current.style.opacity = km > PIN_TO_KM ? "0" : "1";
            }
            const i = Math.round(at.u);
            const next = Math.abs(at.u - i) < NEAR ? i : -1;
            if (next !== due) latest.current(next);
            due = next;
        };
        return onBeat(step, () => gsap.isTweening(at) || !!view.current?.moving(performance.now()) || !!document.querySelector("[data-rising]"));
    }, [at, readings, passing, pin, end]);
    return canvas;
}

function Card({ first, children }: { first?: boolean; children: ReactNode }) {
    return <li className={`absolute inset-x-0 bottom-0 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 ${first ? "" : "invisible"}`}><div>{children}</div></li>;
}
const NAME = "font-display text-[clamp(1.9rem,3.8vw,3.2rem)] font-bold leading-[1.02] tracking-tight";
const SAYS = "mt-3 max-w-md text-[17px] leading-snug text-neutral-50";
const MAIN = "pointer-events-auto rounded-lg bg-white px-5 py-3 font-semibold text-black transition-colors hover:bg-sky-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

function Passed({ stop, children }: { stop: Stop; children?: ReactNode }) {
    return (
        <Card>
            <p className="mb-1.5 text-base text-sky-100">{sayHeight(stop.km)} up</p>
            <h2 data-name className={NAME}>{stop.name}</h2>
            <p className={SAYS}>{stop.says}</p>
            {children}
        </Card>
    );
}

/** Rising, and stopping; from part of the way it goes on. */
function Ride({ rising, midway, onStop, onLift }: { rising: boolean; midway: boolean; onStop: () => void; onLift: () => void }) {
    if (!rising && !midway) return null;
    return <button type="button" data-stops onClick={rising ? onStop : onLift} className="absolute left-5 top-[11.4rem] rounded-lg border border-white/40 bg-black/70 px-4 py-2 text-sm font-medium transition-colors hover:border-white lg:bottom-6 lg:left-1/2 lg:top-auto lg:-translate-x-1/2 lg:px-5 lg:py-2.5">{rising ? "Stop here" : "Carry on rising"}</button>;
}

function useTown() {
    const [from, setFrom] = useState<Guess | null>(null);
    const [town, setTown] = useState<Town | null>(null);
    useEffect(() => void guessPlace().then((p) => setFrom((was) => was ?? p)), []);
    const pick = (t: Town | null) => {
        setTown(t);
        if (t) setFrom({ lat: t.lat, lon: t.lon, name: t.name.split(",")[0], theirs: false });
    };
    return { known: from, from: from ?? KOLKATA, town, pick };
}

export function Up() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const { known, from, town, pick } = useTown();
    const hands: Hands = { readings: useRef(null), passing: useRef(null), pin: useRef(null), end: useRef(null) };
    const { list, show } = useWords();
    const [on, setOn] = useState(0);
    const hint = useRef<HTMLParagraphElement>(null);
    const { at, rising, stop, lift, land } = useAscent(LAST, () => gsap.fromTo(hint.current, { scale: 1.25 }, { scale: 1, duration: 0.6, ease: "elastic.out(1,0.4)", overwrite: true }));
    const canvas = useStage(known, at, hands, (i) => {
        show(i);
        setOn(i);
    });
    const whose = from.theirs ? ", which is about where you are" : town ? "" : ", where I live";
    return (
        <div ref={page} data-way data-rising={rising || undefined} style={{ height: `${LAST * 115 + 100}vh` }} className="relative bg-black text-white">
            <div className="fixed inset-0 overflow-hidden">
                <canvas ref={canvas} role="img" aria-label={`${from.name} from above`} className="absolute inset-0 h-full w-full" />
                <div ref={hands.pin} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 items-center gap-2 text-sm font-semibold [text-shadow:0_1px_6px_#000]">
                    <span className="-ml-1.5 h-3 w-3 rounded-full border-2 border-white bg-rose-500 shadow-[0_0_0_3px_rgba(0,0,0,0.35)]" /><span className="absolute left-3.5 whitespace-nowrap">{from.name}</span>
                </div>
                <Passing ref={hands.passing} />
                <div ref={hands.end} className="invisible absolute inset-0 bg-black opacity-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/up/earthset.webp" alt="The Earth, blue and white, going down behind the Moon" loading="lazy" className="h-full w-full object-cover" />
                </div>
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.85),rgba(0,0,0,0.5)_32%,transparent_55%,transparent_74%,rgba(0,0,0,0.6))] lg:bg-[linear-gradient(90deg,rgba(0,0,0,0.68),rgba(0,0,0,0.5)_18%,rgba(0,0,0,0.2)_36%,rgba(0,0,0,0.05)_48%,transparent_56%,transparent_66%,rgba(0,0,0,0.12)_78%,rgba(0,0,0,0.42))]" />
                <div className="pointer-events-none absolute inset-0 mx-auto flex max-w-[96rem] flex-col justify-between px-5 py-6 [text-shadow:0_1px_12px_rgba(0,0,0,0.75)] pb-12 md:px-8 lg:flex-row lg:items-stretch lg:py-9">
                    <div className="contents lg:relative lg:block lg:w-[28rem]">
                        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                        <a href="/" className="pointer-events-auto self-start text-sm text-neutral-100 transition-colors hover:text-white">← Miit Daga</a>
                        <ol ref={list} aria-live="polite" className="relative min-h-[15rem] lg:absolute lg:inset-0 lg:min-h-0">
                            <Card first>
                                <h1 data-enter="title" className="font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold leading-[0.96] tracking-tight">Go straight up</h1>
                                <p data-enter className={`${SAYS} min-h-[5.6em] lg:min-h-0`}>That&apos;s {from.name} under you{whose}, in real satellite pictures. Rise over it, through the air and out of it, as far as the Moon.</p>
                                <div data-enter className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                                    <button type="button" onClick={lift} className={MAIN}>Lift off</button>
                                    <p ref={hint} className="origin-left text-[15px] font-medium text-white">or scroll up</p>
                                </div>
                                <div data-enter className="pointer-events-auto mt-6 max-w-sm"><TownField label="Go up from another town" town={town} onPick={pick} /></div>
                            </Card>
                            {STOPS.slice(1).map((s, i) => <Passed key={s.name} stop={s}>{s.km === STATION_KM && <StationNow due={on === i + 1} />}</Passed>)}
                            <Card>
                                <h2 data-name className={NAME}>And {from.name} is on it</h2>
                                <p className={SAYS}>The Earth going down behind the Moon. The crew of Artemis II took this as they went round it in April 2026, farther from home than anyone before them.</p>
                                <button type="button" onClick={land} className={`mt-5 ${MAIN}`}>Back down to {from.name}</button>
                            </Card>
                        </ol>
                    </div>
                    <div className="absolute left-5 top-16 md:left-8 lg:static lg:self-center lg:pb-6"><Readings ref={hands.readings} /></div>
                </div>
                <Ride rising={rising} midway={on !== 0 && on !== LAST} onStop={stop} onLift={lift} />
                <p className="absolute bottom-1 right-2 text-[10px] text-white/60 [text-shadow:0_1px_3px_#000]"><a href="https://cloudless.eox.at">EOxCloudless</a> by EOX (contains modified Copernicus Sentinel data 2016), <a href="https://openfreemap.org">OpenFreeMap</a> © OpenMapTiles, data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, NASA</p>
            </div>
        </div>
    );
}
