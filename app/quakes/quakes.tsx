"use client";
import { HomeLink } from "@/components/ui/home-link";
import { useEffect, useMemo, useRef, useState } from "react";
import { secondsTo } from "@/lib/earth-waves";
import { KOLKATA, guessPlace, type Guess } from "@/lib/guess-place";
import { gsap, riseWords, useEntrance, useMotion } from "@/lib/motion";
import { degreesApart, sayAgo, sayEnergy, sayFelt, type Quake } from "@/lib/quakes";
import { readySound, shakePage, soundOf } from "./rumble";
import { Shaken } from "./shaken";
import { useDay } from "./use-day";

// Every earthquake of the last day, on the globe; what a size means; and what it feels like.

const KM_TO_DEGREE = 111.2;
const [NEAR_KM, CATCHES] = [500, 5]; // so near, it might be felt; so big, instruments everywhere have it
const whole = new Intl.NumberFormat("en-US");
const MAIN = "h-11 rounded-lg bg-amber-200 px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40";
const PLAIN = "h-11 rounded-lg border border-white/25 px-4 text-[15px] font-medium text-white transition-colors hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

const sayTime = (seconds: number) => {
    const s = Math.round(seconds); // (rounded first, or it can say "60 s")
    return s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min ${s % 60} s`;
};
/** What it was to someone at home. */
function atHome(q: Quake, home: Guess, now: number) {
    const far = degreesApart(q, home);
    const km = far * KM_TO_DEGREE;
    const takes = secondsTo("push", far);
    const waits = takes - (now - q.t) / 1000;
    const place = `${home.name} is ${whole.format(Math.round(km / 10) * 10)} km away.`;
    if (q.mag >= CATCHES && waits > 0) return `${place} Its first wave gets there in ${sayTime(waits)}.`;
    if (q.mag >= CATCHES) return `${place} Its first wave was there ${sayTime(takes)} later${km < NEAR_KM ? ". Someone there may have felt it." : ": too faint to feel, but not for an instrument."}`;
    return km < NEAR_KM && q.mag > 3 ? `${place} Someone there may have felt it.` : `${place} Nobody there would know.`;
}

function Picked({ q, home, onFeel }: { q: Quake; home: Guess; onFeel: () => void }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => {
        riseWords("[data-big]", { each: 0.05 });
        gsap.from(el.querySelectorAll("[data-line]"), { opacity: 0, y: 14, duration: 0.45, ease: "power2.out", stagger: 0.07, delay: 0.1 });
    }, q.id);
    const now = Date.now();
    return (
        <div ref={box} role="status" className="border-l-2 border-amber-200 pl-4">
            <p className="font-display text-5xl font-bold tabular-nums tracking-tight">{q.mag.toFixed(1)}</p>
            <p data-big className="mt-1 text-lg font-semibold leading-snug">{q.place}</p>
            <p data-line className="mt-1 text-[15px] text-neutral-300">{sayAgo(now - q.t)}, {q.km < 1 ? "right under the ground" : `${Math.round(q.km)} km down`}</p>
            <p data-line className="mt-2.5 text-[15px] leading-snug text-neutral-100">As much energy as {sayEnergy(q.mag)}. {atHome(q, home, now)}</p>
            <button type="button" onClick={onFeel} className={`${MAIN} mt-3.5`}>Feel it</button>
        </div>
    );
}

/** What a size is, for anyone to try. */
function Size({ mag, onMag, onFeel }: { mag: number; onMag: (m: number) => void; onFeel: () => void }) {
    return (
        <div>
            <label className="block">
                <span className="flex items-baseline justify-between"><span className="text-[15px] text-neutral-200">Try a size</span><span className="font-display text-3xl font-bold tabular-nums">{mag.toFixed(1)}</span></span>
                <input type="range" min={1} max={9.5} step={0.1} value={mag} onChange={(e) => onMag(Number(e.target.value))} className="future-range mt-1 block w-full" />
            </label>
            <p className="min-h-[4.2rem] text-[15px] leading-snug text-neutral-200">{sayFelt(mag)} It lets go of as much energy as {sayEnergy(mag)}.</p>
            <button type="button" onClick={onFeel} className={`${PLAIN} mt-1`}>Feel a {mag.toFixed(1)}</button>
            <p className="mt-3 text-[13px] leading-snug text-neutral-400">One more on the scale is about 32 times the energy: a 7 is a thousand 5s.</p>
        </div>
    );
}

function Biggest({ quakes, picked, onPick }: { quakes: Quake[]; picked: Quake | null; onPick: (q: Quake) => void }) {
    const top = useMemo(() => [...quakes].sort((a, b) => b.mag - a.mag).slice(0, 6), [quakes]);
    return (
        <div>
            <p className="text-[15px] text-neutral-300">The biggest of the day</p>
            <ul className="mt-2 divide-y divide-white/10 border-y border-white/10">
                {top.map((q) => (
                    <li key={q.id}>
                        <button type="button" aria-pressed={picked?.id === q.id} onClick={() => onPick(q)} className={`flex w-full items-baseline gap-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${picked?.id === q.id ? "text-amber-200" : "text-neutral-100 hover:text-amber-100"}`}>
                            <span className="w-9 shrink-0 font-display text-xl font-bold tabular-nums">{q.mag.toFixed(1)}</span>
                            <span className="min-w-0 flex-1 text-[15px] leading-snug">{q.place}</span>
                            <span className="shrink-0 text-[13px] text-neutral-400">{sayAgo(Date.now() - q.t)}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function Quakes() {
    const page = useRef<HTMLDivElement>(null);
    const ground = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const [home, setHome] = useState<Guess>(KOLKATA);
    useEffect(() => void guessPlace().then((p) => p.theirs && setHome(p)), []);
    const [picked, setPicked] = useState<Quake | null>(null);
    const [mag, setMag] = useState(5);
    useEffect(() => readySound(), []);
    const { quakes, failed, playing, said, day, load, play, skip } = useDay();
    const choose = (q: Quake) => {
        if (playing) skip();
        setPicked(q);
        setMag(Math.max(1, q.mag));
    };
    const feel = (m: number) => {
        if (ground.current) shakePage(ground.current, m);
        soundOf(m);
    };
    const again = () => {
        setPicked(null);
        play();
    };
    const clock = new Intl.DateTimeFormat("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit" });
    return (
        <div ref={page} className="overflow-x-clip bg-black text-white">
            <div ref={ground} className="relative min-h-dvh">
                <div className="absolute inset-x-0 top-[15.5rem] h-[100vw] max-h-[56dvh] lg:fixed lg:inset-0 lg:h-auto lg:max-h-none"><Shaken quakes={quakes ?? []} day={day} picked={picked} home={home} onPick={choose} /></div>
                <div aria-hidden className="pointer-events-none fixed inset-0 hidden bg-[linear-gradient(90deg,#000_10%,rgba(0,0,0,0.6)_30%,transparent_44%)] lg:block" />
                <div className="pointer-events-none relative max-w-[27rem] px-5 pb-16 pt-6 md:px-8 lg:pt-9 [&>*]:pointer-events-auto">
                    <HomeLink className="text-sm text-neutral-300 transition-colors hover:text-white" />
                    <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.3rem,4.2vw,3.4rem)] font-bold leading-[0.98] tracking-tight">The Earth shook today</h1>
                    <div data-enter className="mt-3 min-h-[5.2rem]">
                        {failed ? <p className="text-base leading-snug text-neutral-200">The list of earthquakes isn&apos;t answering. <button type="button" onClick={() => void load()} className="font-medium underline underline-offset-4">Try again</button></p> : (
                            <>
                                <p className="text-lg leading-snug text-neutral-100"><span className="font-semibold tabular-nums text-amber-200">{said.count || "\u00a0"}</span> earthquakes {playing ? `by ${clock.format(said.upTo)}` : "in the last 24 hours"}. Press any of them.</p>
                                <button type="button" onClick={playing ? skip : again} disabled={!quakes} className={`${PLAIN} mt-3 !h-10 !text-sm`}>{playing ? "Skip to now" : "Play the day again"}</button>
                            </>
                        )}
                    </div>
                    <div className="mt-[calc(min(100vw,56dvh)+1.5rem)] space-y-8 lg:mt-7">
                        {picked && <Picked q={picked} home={home} onFeel={() => feel(picked.mag)} />}
                        <div className="min-h-[20.5rem]">{quakes && <Biggest quakes={quakes} picked={picked} onPick={choose} />}</div>
                        <Size mag={mag} onMag={setMag} onFeel={() => feel(mag)} />
                        <p className="text-[13px] leading-snug text-neutral-500">From the <a href="https://earthquake.usgs.gov/earthquakes/map/" className="underline underline-offset-4 hover:text-white">U.S. Geological Survey</a>, checked every two minutes. The smallest are only counted where there are instruments enough, mostly in the United States. The waves are shown a hundred times as fast as they went.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
