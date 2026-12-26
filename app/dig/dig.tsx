"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { TownField, type Town } from "@/components/ui/town-field";
import { onBeat } from "@/lib/calm";
import { RADIUS, THROUGH, isLand, kmAt, landOnBothEnds, otherSide, stopsFor, whereabouts, type Stop } from "@/lib/dig";
import { KOLKATA, guessPlace, type Guess } from "@/lib/guess-place";
import { sun } from "@/lib/iss-pass";
import { gsap, isCalm, riseWords, useEntrance } from "@/lib/motion";
import { sayMissed } from "@/lib/dig-finds";
import { Finds, type FindsHand } from "./finds";
import { Gauges, sayKm, type GaugesHand } from "./gauges";
import { makeHum, type Hum } from "./hum";
import { Knock } from "./knock";
import { holdLamp } from "./lamp";
import { Lantern } from "./lantern";
import { makeShaft } from "./shaft";
import { useDescent } from "./use-descent";

// Straight down from the visitor's own town, through the middle of the Earth, and out on
// the other side.

const RAD = Math.PI / 180;
const CORE_KM = 2891;
const NEAR = 0.44; // of a stop either side of one, while its words are up

/** How it is where it comes out, now: by day or night, and the hour by the Sun. */
function thereNow(at: { lat: number; lon: number }) {
    const now = new Date();
    const { dec, lon } = sun(now);
    const height = Math.asin(Math.sin(at.lat * RAD) * Math.sin(dec) + Math.cos(at.lat * RAD) * Math.cos(dec) * Math.cos(at.lon * RAD - lon));
    const hour = (now.getUTCHours() + now.getUTCMinutes() / 60 + at.lon / 15 + 24) % 24;
    return { day: Math.max(0, Math.min(1, (height / RAD + 6) / 10)), hour: Math.round(hour) % 24 };
}
function sayHour(h: number) {
    if (h === 0) return "midnight";
    if (h === 12) return "noon";
    const part = h < 12 ? "in the morning" : h < 18 ? "in the afternoon" : "at night";
    return `${h % 12} ${part}`;
}

type Way = { stops: Stop[]; sea: boolean; out: string; /** how much of the land has land opposite, in hundredths */ dry: number; day: number; hour: number };
function wayFrom(from: Guess): Way {
    const there = otherSide(from);
    const sea = !isLand(there);
    return { stops: stopsFor(sea), sea, out: whereabouts(there), dry: Math.round(landOnBothEnds() * 100), ...thereNow(there) };
}

/** The shaft and the gauges, kept to how far down it is; `onStop` hears which words are due. */
function useStage(way: Way, at: { u: number }, hum: RefObject<Hum | null>, onStop: (i: number) => void) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const gauges = useRef<GaugesHand>(null);
    const finds = useRef<FindsHand>(null);
    const lantern = useRef<HTMLDivElement>(null);
    const latest = useRef(onStop);
    latest.current = onStop;
    useEffect(() => {
        const cv = canvas.current;
        if (!cv) return;
        const shaft = makeShaft(cv, () => {});
        shaft?.lay(way.stops, way.sea);
        let due = -2;
        let was = { u: at.u, now: performance.now() };
        const t0 = performance.now();
        const lamp = holdLamp(lantern.current);
        const step = (now: number) => {
            const light = lamp.at(now);
            shaft?.paint({ u: at.u, seconds: isCalm() ? 20 : 20 + (now - t0) / 1000, day: way.day, lamp: light });
            finds.current?.show(way.stops, at.u, light);
            const km = kmAt(way.stops, at.u);
            gauges.current?.show(km, way.sea);
            hum.current?.at(km, way.sea, Math.abs(at.u - was.u) / Math.max(0.001, (now - was.now) / 1000));
            was = { u: at.u, now };
            const i = Math.round(at.u);
            // (it isn't out till it's out)
            const next = Math.abs(at.u - i) < (i === way.stops.length - 1 ? 0.06 : NEAR) ? i : -1;
            if (next !== due) latest.current(next);
            due = next;
        };
        const stop = onBeat(step, () => gsap.isTweening(at) || lamp.moving() || !!document.querySelector("[data-falling]"));
        return () => {
            stop();
            lamp.drop();
        };
    }, [way, at, hum]);
    return { canvas, gauges, finds, lantern };
}

/** The sound of it, for whoever wants it. */
function useHum() {
    const hum = useRef<Hum | null>(null);
    const [on, setOn] = useState(false);
    const off = () => {
        hum.current?.stop();
        hum.current = null;
    };
    useEffect(() => off, []);
    const toggle = () => {
        if (on) off();
        else hum.current = makeHum();
        setOn(!on);
    };
    return { hum, on, toggle };
}

/** What's been dug out so far; `onFind` hears of each. */
function useBag(onFind: () => void) {
    const [found, setFound] = useState<string[]>([]);
    const find = (id: string) => {
        onFind();
        setFound((all) => (all.includes(id) ? all : [...all, id]));
    };
    return { found, find };
}

/** What someone weighs, so it can be said in kilos on the way down. It stays on the page. */
function Weight({ onWeigh }: { onWeigh: (kg: number | null) => void }) {
    return (
        <label className="w-28 shrink-0 text-sm text-neutral-300">
            You weigh, in kg
            <input type="number" inputMode="decimal" min={1} max={400} placeholder="70" onChange={(e) => onWeigh(Number(e.target.value) > 0 ? Math.min(400, Number(e.target.value)) : null)} className="mt-1.5 block h-12 w-full rounded-lg border border-white/20 bg-black/60 px-3.5 text-base text-white placeholder:text-neutral-500 focus:border-amber-200 focus:outline-none" />
        </label>
    );
}

/** Puts one stop's words up, and takes the last one's down. */
function useWords() {
    const list = useRef<HTMLOListElement>(null);
    const up = useRef(-1);
    const show = (i: number) => {
        const all = list.current?.children;
        if (!all || up.current === i) return;
        const [was, now] = [all[up.current], all[i]];
        const quick = isCalm() ? 0 : 1;
        if (was) gsap.to(was, { autoAlpha: 0, y: -28 * quick, duration: 0.28 * quick, ease: "power2.in", overwrite: true });
        if (now) {
            gsap.fromTo(now, { autoAlpha: 0, y: 34 * quick }, { autoAlpha: 1, y: 0, duration: 0.55 * quick, delay: was ? 0.12 * quick : 0, ease: "power3.out", overwrite: true });
            const title = now.querySelector("[data-name]");
            if (title && quick) riseWords(title, { each: 0.05, delay: 0.15 });
        }
        up.current = i;
    };
    return { list, show };
}

function Card({ first, children }: { first?: boolean; children: ReactNode }) {
    return <li className={`absolute inset-x-0 bottom-0 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 ${first ? "" : "invisible"}`}><div>{children}</div></li>;
}
const NAME = "font-display text-[clamp(1.9rem,3.8vw,3.2rem)] font-bold leading-[1.02] tracking-tight";
const SAYS = "mt-3 max-w-md text-[17px] leading-snug text-neutral-100";
const MAIN = "pointer-events-auto rounded-lg bg-amber-100 px-5 py-3 font-semibold text-black transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** What's said at one of the stops on the way. */
function Passed({ stop, children }: { stop: Stop; children: ReactNode }) {
    return (
        <Card>
            <p className="mb-1.5 text-base text-amber-100">{stop.km > RADIUS ? `${sayKm(THROUGH - stop.km)} to the way out` : `${sayKm(stop.km)} down`}</p>
            <h2 data-name className={NAME}>{stop.name}</h2>
            <p className={SAYS}>{stop.says}</p>
            {children}
        </Card>
    );
}

/** What's said where it comes out. */
function Out({ way, home, found, onBack }: { way: Way; home: string; found: string[]; onBack: () => void }) {
    const missed = sayMissed(found);
    return (
        <>
            <h2 data-name className={NAME}>You&apos;re out, {way.out}</h2>
            <p className={SAYS}>By the Sun it&apos;s about {sayHour(way.hour)} here. It&apos;s always so: your noon is midnight on this side, and your summer is winter.</p>
            <p className={SAYS}>{way.sea ? "Coming up in the sea is what usually happens" : "You were lucky to come up on land"}. Only {way.dry}% of the world&apos;s land has land on the other side.</p>
            <p className={SAYS}>{missed ? `Still in the walls: ${missed}.` : "And you found everything there was in the walls."}</p>
            <button type="button" onClick={onBack} className={`mt-5 ${MAIN}`}>Back to {home}</button>
        </>
    );
}

/** The sound, and falling: stopped on the way, it can go on from there. */
function Controls({ loud, onLoud, falling, midway, onStop, onFall }: { loud: boolean; onLoud: () => void; falling: boolean; midway: boolean; onStop: () => void; onFall: () => void }) {
    return (
        <>
            <button type="button" aria-pressed={loud} onClick={onLoud} className="absolute right-5 top-5 rounded-lg border border-white/30 bg-black/50 px-3.5 py-2 text-sm transition-colors hover:border-white md:right-8">{loud ? "Sound is on" : "Turn sound on"}</button>
            {(falling || midway) && (
                <button type="button" onClick={falling ? onStop : onFall} className="absolute left-5 top-[11.4rem] rounded-lg border border-white/40 bg-black/70 px-4 py-2 text-sm font-medium transition-colors hover:border-white lg:bottom-6 lg:left-1/2 lg:top-auto lg:-translate-x-1/2 lg:px-5 lg:py-2.5">{falling ? "Stop here" : "Carry on falling"}</button>
            )}
        </>
    );
}

export function Dig() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const [from, setFrom] = useState<Guess>(KOLKATA);
    const [town, setTown] = useState<Town | null>(null);
    useEffect(() => void guessPlace().then((p) => p.theirs && setFrom(p)), []);
    const way = useMemo(() => wayFrom(from), [from]);
    const { at, falling, jump, stop } = useDescent(way.stops);
    const { list, show } = useWords();
    const { hum, on: loud, toggle } = useHum();
    const [on, setOn] = useState(0);
    const { canvas, gauges, finds, lantern } = useStage(way, at, hum, (i) => {
        show(i);
        setOn(i);
    });
    const pick = (t: Town | null) => {
        setTown(t);
        if (t) setFrom({ lat: t.lat, lon: t.lon, name: t.name.split(",")[0], theirs: false });
    };
    const { found, find } = useBag(() => {
        stop();
        hum.current?.found();
    });
    const again = () => window.scrollTo({ top: 0, behavior: isCalm() ? "auto" : "smooth" });
    const whose = from.theirs ? ", which is about where you are," : town ? "" : ", where I live,";
    return (
        <div ref={page} data-way data-falling={falling || undefined} style={{ height: `${(way.stops.length - 1) * 115 + 100}vh` }} className="relative bg-black text-white">
            <div className="fixed inset-0 overflow-hidden">
                <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.88),rgba(0,0,0,0.6)_34%,transparent_58%,transparent_70%,rgba(0,0,0,0.8))] lg:bg-[linear-gradient(90deg,rgba(0,0,0,0.82),rgba(0,0,0,0.5)_32%,transparent_52%,transparent_72%,rgba(0,0,0,0.6))]" />
                <Finds ref={finds} found={found} onFind={find} />
                <div className="pointer-events-none absolute inset-0 mx-auto flex max-w-[96rem] flex-col justify-between px-5 py-6 [text-shadow:0_1px_12px_rgba(0,0,0,0.9)] md:px-8 lg:flex-row lg:items-stretch lg:py-9">
                    <div className="contents lg:relative lg:block lg:w-[28rem]">
                        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                        <a href="/" className="pointer-events-auto self-start text-sm text-neutral-200 transition-colors hover:text-white">← Miit Daga</a>
                        <ol ref={list} aria-live="polite" className="relative min-h-[15rem] lg:absolute lg:inset-0 lg:min-h-0">
                            <Card first>
                                <h1 data-enter="title" className="font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold leading-[0.96] tracking-tight">Dig straight down</h1>
                                <p data-enter className={SAYS}>From {from.name}{whose} through the middle of the Earth and out the other side. Scroll to dig. Six things are buried in the walls: light them up, and press them to dig them out.</p>
                                <div data-enter className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                                    <button type="button" onClick={jump} className={MAIN}>Jump in instead</button>
                                    <span className="text-sm text-neutral-200">A 38-minute fall, in 38 seconds</span>
                                </div>
                                <div data-enter className="pointer-events-auto mt-6 flex max-w-md items-end gap-3">
                                    <div className="min-w-0 flex-1"><TownField label="Dig from another town" town={town} onPick={pick} /></div>
                                    <Weight onWeigh={(kg) => gauges.current?.weigh(kg)} />
                                </div>
                            </Card>
                            {way.stops.slice(1, -1).map((s) => <Passed key={s.name} stop={s}>{s.km === CORE_KM && <Knock gauges={gauges} onKnock={() => hum.current?.thud()} />}</Passed>)}
                            <Card><Out way={way} home={from.name} found={found} onBack={again} /></Card>
                        </ol>
                    </div>
                    <div className="absolute left-5 top-16 md:left-8 lg:static lg:self-center"><Gauges ref={gauges} /></div>
                </div>
                <Controls loud={loud} onLoud={toggle} falling={falling} midway={on !== 0 && on !== way.stops.length - 1} onStop={stop} onFall={jump} />
                <Lantern ref={lantern} />
            </div>
        </div>
    );
}
