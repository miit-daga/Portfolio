"use client";
import { useEffect, useRef, useState } from "react";
import { TownField, type Town } from "@/components/ui/town-field";
import { onBeat } from "@/lib/calm";
import { momentOf, sayCovered, sayWait, type Eclipse, type Frame } from "@/lib/eclipse-view";
import { gsap, isCalm, riseWords, useEntrance, useMotion } from "@/lib/motion";
import { makeSun } from "./sun";
import { Through } from "./through";
import { DARK, useEclipses, useThrough, type Place } from "./use-eclipses";

// The next eclipse of the Sun over the visitor's own town, minute by minute, as it will
// look from there.

const GLASSES_OFF_S = [26, 7]; // so many seconds before it's total the glasses begin to come off, and are

const SOON = 12; // years someone might wait
const dayOf = (t: number, zone: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: zone }).format(t);

/** How far the glasses are off at a moment: only ever while it's total, or all but. */
function glassesOff(e: Eclipse, t: number) {
    if (e.kind !== "total" || !e.whole) return 0;
    const outside = Math.max(e.whole.from - t, t - e.whole.to) / 1000;
    const k = Math.max(0, Math.min(1, (GLASSES_OFF_S[0] - outside) / (GLASSES_OFF_S[0] - GLASSES_OFF_S[1])));
    return k * k * (3 - 2 * k);
}

function Picture({ now, off, tree }: { now: Frame | null; off: number; tree: boolean }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const latest = useRef({ now, off });
    latest.current = { now, off };
    const [view] = useState(() => ({ tree: 0 }));
    useEffect(() => void gsap.to(view, { tree: tree ? 1 : 0, duration: isCalm() ? 0 : 1.1, ease: "power2.inOut" }), [view, tree]);
    useEffect(() => {
        const sun = canvas.current && makeSun(canvas.current);
        if (!sun) return;
        return onBeat((t) => {
            const { now: at, off: whole } = latest.current;
            sun.paint({ x: at?.x ?? 9, y: at?.y ?? 9, m: at?.m ?? 1, whole, tree: view.tree, seconds: isCalm() ? 20 : t / 1000 });
        }, () => true);
    }, [view]);
    return <canvas ref={canvas} role="img" aria-label={tree ? "The ground under a tree, dappled with pictures of the Sun" : "The Sun, and the Moon in front of it"} className="absolute inset-0 h-full w-full" />;
}

const PICK = "rounded-lg border px-3.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
const ON = "border-amber-200 bg-amber-200/15 text-amber-50";
const NOT = "border-white/20 bg-black/40 text-neutral-200 hover:border-white/60";

/** Two ways of looking at it. */
function Ways({ tree, onTree, off }: { tree: boolean; onTree: (v: boolean) => void; off: boolean }) {
    return (
        <div>
            <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={!tree} onClick={() => onTree(false)} className={`${PICK} ${tree ? NOT : ON}`}>Look up</button>
                <button type="button" aria-pressed={tree} onClick={() => onTree(true)} className={`${PICK} ${tree ? ON : NOT}`}>Look under a tree</button>
            </div>
            <p className="mt-2 min-h-[2.8rem] text-[13px] leading-snug text-neutral-400">
                {tree ? "Every gap between the leaves throws a picture of the Sun on the ground. On other days they're round, and nobody notices." : off ? "It's total: now, and only now, the glasses can come off." : "As it looks through eclipse glasses. Never look at it without them."}
            </p>
        </div>
    );
}

const calendar = (e: Eclipse, place: Place) => {
    const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, "");
    const [from, to] = [e.frames[0].t, e.frames[e.frames.length - 1].t];
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//miitdaga.in//eclipse//EN", "BEGIN:VEVENT", `UID:${e.peak}-eclipse@miitdaga.in`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(from)}`, `DTEND:${stamp(to)}`, `SUMMARY:Eclipse of the Sun over ${place.name} (${sayCovered(e.covered)})`, "DESCRIPTION:Never look at it without eclipse glasses. https://miitdaga.in/eclipse", "BEGIN:VALARM", "TRIGGER:-P7D", "ACTION:DISPLAY", "DESCRIPTION:An eclipse next week: get eclipse glasses", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
    return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
};

function Headline({ e, place }: { e: Eclipse; place: Place }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, () => void riseWords("[data-big]", { each: 0.05 }), e.peak);
    const kind = { part: `${sayCovered(e.covered)} of the Sun goes behind the Moon.`, ring: "The Moon fits inside the Sun, and leaves a ring of fire.", total: `The whole Sun goes, for ${Math.floor(((e.whole?.to ?? 0) - (e.whole?.from ?? 0)) / 60_000)} min ${Math.round((((e.whole?.to ?? 0) - (e.whole?.from ?? 0)) / 1000) % 60)} s. It gets dark, and the stars come out.` }[e.kind];
    return (
        <div ref={box}>
            <p data-big className="font-display text-[clamp(1.8rem,3vw,2.6rem)] font-bold leading-[1.05] tracking-tight">{dayOf(e.peak, place.zone)}</p>
            <p className="mt-1.5 text-base text-amber-100">{sayWait(e.peak - Date.now())[0].toUpperCase() + sayWait(e.peak - Date.now()).slice(1)}</p>
            <p className="mt-2 text-base leading-snug text-neutral-200">{kind}</p>
        </div>
    );
}

/** The ones after it, and where it goes dark sooner. */
function Others({ found }: { found: ReturnType<typeof useEclipses> }) {
    const { place, goDark, all, pick, setPick, total } = found;
    const long = total === undefined ? `Looking for the next total one over ${place.name}.` : total === null ? `There's no total one over ${place.name} for at least 900 years.` : `The next total one over ${place.name} is in ${total}.`;
    return (
        <div className="space-y-5">
            <div>
                <p className="text-sm text-neutral-300">The next few over {place.name}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                    {all?.map((e, i) => (
                        <li key={e.peak}>
                            <button type="button" aria-pressed={i === pick} onClick={() => setPick(i)} className={`${PICK} ${i === pick ? ON : NOT}`}>{new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: place.zone }).format(e.peak)}, {e.kind === "total" ? "total" : e.kind === "ring" ? "a ring" : sayCovered(e.covered)}</button>
                        </li>
                    ))}
                </ul>
            </div>
            <div>
                <p role="status" className="text-[15px] leading-snug text-neutral-200">{long}{(total === null || (total ?? 0) > new Date().getFullYear() + SOON) && " To see one sooner, you'd have to travel."}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                    {DARK.filter((d) => d.name !== place.name).map((d) => <button key={d.name} type="button" onClick={() => goDark(d)} className={`${PICK} ${NOT}`}>See it go dark in {d.name}</button>)}
                </div>
            </div>
        </div>
    );
}

export function EclipseOver() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const found = useEclipses();
    const { place, setPlace, all, pick } = found;
    const [town, setTown] = useState<Town | null>(null);
    const [tree, setTree] = useState(false);
    const e = all?.[pick] ?? null;
    const through = useThrough(e);
    const now = e && momentOf(e, through.share);
    const off = e && now ? glassesOff(e, now.t) : 0;
    const go = (t: Town | null) => {
        setTown(t);
        if (t) setPlace({ lat: t.lat, lon: t.lon, zone: t.zone, name: t.name.split(",")[0], theirs: false });
    };
    return (
        <div ref={page} className="relative min-h-dvh bg-black text-white">
            <div className="absolute inset-x-0 top-0 h-[62dvh] lg:fixed lg:h-dvh"><Picture now={now} off={off} tree={tree} /></div>
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[62dvh] bg-[linear-gradient(to_bottom,rgba(0,0,0,0.75),transparent_38%,transparent_80%,#000)] lg:fixed lg:h-dvh lg:bg-[linear-gradient(90deg,rgba(0,0,0,0.92),rgba(0,0,0,0.7)_32%,transparent_52%)]" />
            <div className="relative max-w-[29rem] px-5 pb-16 pt-6 md:px-8 lg:pt-9">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-white">← Miit Daga</a>
                <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.1rem,3.9vw,3.2rem)] font-bold leading-[1] tracking-tight">The next eclipse over you</h1>
                <p data-enter className="mt-3 text-base leading-snug text-neutral-300">The Moon in front of the Sun, minute by minute, as it will look from {place.name}{place.theirs ? ", which is about where you are" : ""}.</p>
                <div className="mt-[38dvh] space-y-6 lg:mt-7">
                    {e ? <Headline e={e} place={place} /> : <p className="text-lg text-neutral-300">Working it out.</p>}
                    {e && <Through e={e} zone={place.zone} through={through} />}
                    <Ways tree={tree} onTree={setTree} off={off > 0.9} />
                    {e && <a href={calendar(e, place)} download="eclipse.ics" className={`${PICK} ${NOT} inline-block`}>Put it in your calendar</a>}
                    <Others found={found} />
                    <TownField label="Look from another town" town={town} onPick={go} />
                    <p className="text-[13px] leading-snug text-neutral-500">The corona is NASA&apos;s photograph of the eclipse of 21 August 2017, by Aubrey Gemignani.</p>
                </div>
            </div>
        </div>
    );
}
