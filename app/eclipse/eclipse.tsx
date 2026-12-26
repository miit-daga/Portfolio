"use client";
import { useEffect, useRef, useState } from "react";
import { TownField, type Town } from "@/components/ui/town-field";
import { onBeat } from "@/lib/calm";
import { coveredAt, momentOf, sayCovered, sayWait, shareOf, type Eclipse, type Frame, type Of } from "@/lib/eclipse-view";
import { gsap, isCalm, riseWords, useEntrance, useMotion } from "@/lib/motion";
import { makeSun } from "./sun";
import { Through } from "./through";
import { DARK, useEclipses, useThrough, type Place } from "./use-eclipses";

// The next eclipse over the visitor's own town, the Sun's or the Moon's, minute by minute,
// as it will look from there.

const GLASSES_OFF_S = [26, 7]; // so many seconds before it's total the glasses begin to come off, and are

const CLEAR = 0.25; // covered at least so much, the spots are plainly bitten into
const SOON = 12; // years someone might wait
const dayOf = (t: number, zone: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: zone }).format(t);

/** How far the glasses are off at a moment: only ever while it's total, or all but. */
function glassesOff(e: Eclipse, t: number) {
    if (e.of !== "sun" || e.kind !== "total" || !e.whole) return 0;
    const outside = Math.max(e.whole.from - t, t - e.whole.to) / 1000;
    const k = Math.max(0, Math.min(1, (GLASSES_OFF_S[0] - outside) / (GLASSES_OFF_S[0] - GLASSES_OFF_S[1])));
    return k * k * (3 - 2 * k);
}

function Picture({ of, now, off, tree }: { of: Of; now: Frame | null; off: number; tree: boolean }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const latest = useRef({ of, now, off });
    latest.current = { of, now, off };
    const [view] = useState(() => ({ tree: 0 }));
    useEffect(() => void gsap.to(view, { tree: tree ? 1 : 0, duration: isCalm() ? 0 : 1.1, ease: "power2.inOut" }), [view, tree]);
    useEffect(() => {
        const sun = canvas.current && makeSun(canvas.current);
        if (!sun) return;
        return onBeat((t) => {
            const { of: which, now: at, off: whole } = latest.current;
            sun.paint({ of: which, soft: at?.p ?? 4.7, tilt: at?.tilt ?? 0, x: at?.x ?? 9, y: at?.y ?? 9, m: at?.m ?? 1, whole, tree: view.tree, seconds: isCalm() ? 20 : t / 1000 });
        }, () => true);
    }, [view]);
    return <canvas ref={canvas} role="img" aria-label={of === "moon" ? "The Moon, and the Earth's shadow on it" : tree ? "The ground under a tree, dappled with pictures of the Sun" : "The Sun, and the Moon in front of it"} className="absolute inset-0 h-full w-full" />;
}

const PICK = "rounded-lg border px-3.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
const ON = "border-amber-200 bg-amber-200/15 text-amber-50";
const NOT = "border-white/20 bg-black/40 text-neutral-200 hover:border-white/60";

/** On a phone the picture is up at the top, out of sight of what changes it. */
const showPicture = () => void (window.innerWidth < 1024 && window.scrollTo({ top: 0, behavior: isCalm() ? "auto" : "smooth" }));
/** Which of them bites deepest, if the one that's shown hardly does. */
function plainest(all: Eclipse[], shown: number) {
    if (!all[shown] || all[shown].covered >= CLEAR) return null;
    const most = all.reduce((best, x, i) => (x.covered > all[best].covered ? i : best), 0);
    return all[most].covered >= CLEAR ? most : null;
}

/** The Sun as it is at that moment, small: what each spot on the ground is a picture of. */
function SunNow({ now }: { now: Frame }) {
    return (
        <figure className="absolute bottom-[9%] right-4 z-10 flex items-center gap-3 rounded-xl bg-black/85 py-2.5 pl-3 pr-4 lg:bottom-auto lg:right-8 lg:top-8 lg:gap-4 lg:py-4 lg:pl-4 lg:pr-6">
            <svg aria-hidden viewBox="-1.15 -1.15 2.3 2.3" className="h-14 w-14 lg:h-24 lg:w-24">
                <mask id="bite"><circle r="1" fill="#fff" /><circle cx={now.x} cy={-now.y} r={now.m} fill="#000" /></mask>
                <circle r="1" fill="#fbbf24" mask="url(#bite)" />
                <circle r="1" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="0.03" />
            </svg>
            <figcaption className="max-w-[9.5rem] text-[13px] leading-snug text-neutral-100 lg:max-w-[11rem] lg:text-[15px]">The Sun right now. Every spot of light on the ground is this shape, upside down.</figcaption>
        </figure>
    );
}

/** What there is to see under the tree, just then. */
function underTheTree(covered: number) {
    if (covered < 0.005) return "At this moment nothing covers the Sun, so every spot is round. Drag the graph, and watch them change.";
    if (covered < CLEAR) return `The Moon has bitten ${sayCovered(covered)} out of the Sun, so every spot has a small bite out of it too.`;
    return "The Moon has bitten so far into the Sun that every spot is a crescent.";
}
type WaysProps = { tree: boolean; onTree: (v: boolean) => void; off: boolean; covered: number; /** goes to one there where it's plainer to see */ better: (() => void) | null };
/** Two ways of looking at it. */
function Ways({ tree, onTree, off, covered, better }: WaysProps) {
    return (
        <div>
            <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={!tree} onClick={() => onTree(false)} className={`${PICK} ${tree ? NOT : ON}`}>Look up at the Sun</button>
                <button type="button" aria-pressed={tree} onClick={() => onTree(true)} className={`${PICK} ${tree ? ON : NOT}`}>Look at the ground under a tree</button>
            </div>
            {tree ? (
                <div className="mt-2.5 space-y-2 text-[15px] leading-snug text-neutral-200">
                    <p>You&apos;re looking down at the pavement. The spots are sunlight that has come through gaps between the leaves, and each one is a small picture of the Sun.</p>
                    <p className="text-amber-100">{underTheTree(covered)}</p>
                    {better && <button type="button" onClick={better} className={`${PICK} ${NOT}`}>Show me one with crescents</button>}
                </div>
            ) : (
                <p className="mt-2 min-h-[2.8rem] text-[13px] leading-snug text-neutral-400">{off ? "It's total: now, and only now, the glasses can come off." : "As it looks through eclipse glasses. Never look at it without them."}</p>
            )}
        </div>
    );
}

const calendar = (e: Eclipse, place: Place) => {
    const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, "");
    const [from, to] = [e.frames[0].t, e.frames[e.frames.length - 1].t];
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//miitdaga.in//eclipse//EN", "BEGIN:VEVENT", `UID:${e.peak}-eclipse@miitdaga.in`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(from)}`, `DTEND:${stamp(to)}`, `SUMMARY:Eclipse of the ${e.of === "sun" ? "Sun" : "Moon"} over ${place.name} (${sayCovered(e.covered)})`, `DESCRIPTION:${e.of === "sun" ? "Never look at it without eclipse glasses." : "No glasses needed."} https://miitdaga.in/eclipse`, "BEGIN:VALARM", "TRIGGER:-P7D", "ACTION:DISPLAY", `DESCRIPTION:An eclipse next week${e.of === "sun" ? ": get eclipse glasses" : ""}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
    return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
};

/** What happens in it, in a sentence. */
function tellOf(e: Eclipse) {
    const seconds = Math.round(((e.whole?.to ?? 0) - (e.whole?.from ?? 0)) / 1000);
    const long = seconds >= 3600 ? `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min` : e.of === "moon" ? `${Math.round(seconds / 60)} minutes` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
    if (e.of === "moon") return e.kind === "total" ? `The whole Moon goes into the Earth's shadow and turns red, for ${long}.` : `${sayCovered(e.covered)} of the Moon goes into the Earth's shadow.`;
    if (e.kind === "total") return `The whole Sun goes, for ${long}. It gets dark, and the stars come out.`;
    return e.kind === "ring" ? "The Moon fits inside the Sun, and leaves a ring of fire." : `${sayCovered(e.covered)} of the Sun goes behind the Moon.`;
}

function Headline({ e, place }: { e: Eclipse; place: Place }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, () => void riseWords("[data-big]", { each: 0.05 }), e.peak);
    const wait = sayWait(e.peak - Date.now());
    return (
        <div ref={box}>
            <p data-big className="font-display text-[clamp(1.8rem,3vw,2.6rem)] font-bold leading-[1.05] tracking-tight">{dayOf(e.peak, place.zone)}</p>
            <p className="mt-1.5 text-base text-amber-100">{wait[0].toUpperCase() + wait.slice(1)}</p>
            <p className="mt-2 text-base leading-snug text-neutral-200">{tellOf(e)}</p>
        </div>
    );
}

const WHICH: [Of, string][] = [["sun", "The Sun"], ["moon", "The Moon"]];
/** The Sun's or the Moon's, with when the next of each is. */
function Which({ found }: { found: ReturnType<typeof useEclipses> }) {
    const { of, setOf, both, place } = found;
    return (
        <div className="grid max-w-sm grid-cols-2 gap-2">
            {WHICH.map(([id, name]) => {
                const next = both?.[id][0];
                return (
                    <button key={id} type="button" aria-pressed={of === id} onClick={() => setOf(id)} className={`${PICK} ${of === id ? ON : NOT}`}>
                        <span className="block text-base font-semibold">{name}</span>
                        <span className="block text-[13px] text-neutral-300">{next ? `next in ${new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: place.zone }).format(next.peak)}` : "\u00a0"}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** When the Sun next goes dark there, and where it does sooner. */
function Darker({ found }: { found: ReturnType<typeof useEclipses> }) {
    const { place, goDark, total } = found;
    const long = total === undefined ? `Looking for the next total one over ${place.name}.` : total === null ? `There's no total one over ${place.name} for at least 900 years.` : `The next total one over ${place.name} is in ${total}.`;
    return (
        <div>
            <p role="status" className="text-[15px] leading-snug text-neutral-200">{long}{(total === null || (total ?? 0) > new Date().getFullYear() + SOON) && " To see one sooner, you'd have to travel."}</p>
            <div className="mt-2 flex flex-wrap gap-2">
                {DARK.filter((d) => d.name !== place.name).map((d) => <button key={d.name} type="button" onClick={() => goDark(d)} className={`${PICK} ${NOT}`}>See it go dark in {d.name}</button>)}
            </div>
        </div>
    );
}

/** The ones after it. */
function Others({ found }: { found: ReturnType<typeof useEclipses> }) {
    const { place, of, all, pick, setPick } = found;
    return (
        <div className="space-y-5">
            <div>
                <p className="text-sm text-neutral-300">The {of === "sun" ? "Sun" : "Moon"}&apos;s next few over {place.name}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                    {all?.map((e, i) => (
                        <li key={e.peak}>
                            <button type="button" aria-pressed={i === pick} onClick={() => setPick(i)} className={`${PICK} ${i === pick ? ON : NOT}`}>{new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: place.zone }).format(e.peak)}, {e.kind === "total" ? "total" : e.kind === "ring" ? "a ring" : sayCovered(e.covered)}</button>
                        </li>
                    ))}
                </ul>
            </div>
            {of === "sun" && <Darker found={found} />}
        </div>
    );
}

export function EclipseOver() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const found = useEclipses();
    const { place, setPlace, of, all, pick, setPick } = found;
    const [town, setTown] = useState<Town | null>(null);
    const [tree, setTree] = useState(false);
    const e = all?.[pick] ?? null;
    const through = useThrough(e);
    const now = e && momentOf(e, through.share);
    const off = e && now ? glassesOff(e, now.t) : 0;
    // (looked for on the ground, it's shown at its deepest, where there's something to see)
    const lookDown = (v: boolean) => {
        setTree(v);
        if (v && e) through.drag(shareOf(e, e.peak));
        showPicture();
    };
    const most = plainest(all ?? [], pick);
    const plainer = most === null ? null : () => {
        setPick(most);
        showPicture();
    };
    const onGround = tree && of === "sun";
    const go = (t: Town | null) => {
        setTown(t);
        if (t) setPlace({ lat: t.lat, lon: t.lon, zone: t.zone, name: t.name.split(",")[0], theirs: false });
    };
    return (
        <div ref={page} className="relative min-h-dvh bg-black text-white">
            <div className="absolute inset-x-0 top-0 h-[62dvh] lg:fixed lg:h-dvh"><Picture of={of} now={now} off={off} tree={onGround} />{onGround && now && <SunNow now={now} />}</div>
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[62dvh] bg-[linear-gradient(to_bottom,rgba(0,0,0,0.75),transparent_38%,transparent_80%,#000)] lg:fixed lg:h-dvh lg:bg-[linear-gradient(90deg,rgba(0,0,0,0.92),rgba(0,0,0,0.7)_32%,transparent_52%)]" />
            <div className="relative max-w-[29rem] px-5 pb-16 pt-6 md:px-8 lg:pt-9">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-white">← Miit Daga</a>
                <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.1rem,3.9vw,3.2rem)] font-bold leading-[1] tracking-tight">The next eclipse over you</h1>
                <p data-enter className="mt-3 text-base leading-snug text-neutral-300">The Sun&apos;s and the Moon&apos;s, minute by minute, as they will look from {place.name}{place.theirs ? ", which is about where you are" : ""}.</p>
                <div className="mt-[38dvh] space-y-6 lg:mt-7">
                    <Which found={found} />
                    {e ? <Headline e={e} place={place} /> : <p className="text-lg text-neutral-300">Working it out.</p>}
                    {e && <Through e={e} zone={place.zone} through={through} />}
                    {of === "sun" ? <Ways tree={tree} onTree={lookDown} off={off > 0.9} covered={now ? coveredAt(now) : 0} better={plainer} /> : <p className="text-[15px] leading-snug text-neutral-300">No glasses needed: the Moon is safe to look at. It goes red because the only sunlight that still reaches it has come round the edge of the Earth, through the air: every sunrise and sunset there is, all at once.</p>}
                    {e && <a href={calendar(e, place)} download="eclipse.ics" className={`${PICK} ${NOT} inline-block`}>Put it in your calendar</a>}
                    <Others found={found} />
                    <TownField label="Look from another town" town={town} onPick={go} />
                    <p className="text-[13px] leading-snug text-neutral-500">The corona is NASA&apos;s photograph of the eclipse of 21 August 2017, by Aubrey Gemignani.</p>
                </div>
            </div>
        </div>
    );
}
