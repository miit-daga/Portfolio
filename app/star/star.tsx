"use client";
import { useEffect, useRef, useState } from "react";
import { HomeLink } from "@/components/ui/home-link";
import { onBeat } from "@/lib/calm";
import { visitStar } from "@/lib/feed-star";
import { lasting } from "@/lib/light-mail";
import { isOwnVisit } from "@/lib/own-visits";
import { diesAt, failing, isOut, kindOf, type Dead, type End, type Star, type StarNow } from "@/lib/visitors-star";
import { gsap, isCalm, useEntrance, useMotion } from "@/lib/motion";
import { useScrollIn } from "@/lib/scroll-in";
import { makePainter, type Look } from "./paint";

// The visitors' star, as it is now: how many have fed it, how long it has left, and the
// ones before it. Whoever finds it gone sees how it went, and then lights the next.

const ENDING_S = 9;
const BIRTH_S = 6;
const AFTER: Record<End, [number, number, number]> = { "white dwarf": [0.85, 0.92, 1], "neutron star": [0.6, 0.78, 1], "black hole": [0, 0, 0] };
const VIOLENT: Record<End, number> = { "white dwarf": 0.12, "neutron star": 0.8, "black hole": 1 };
/** Where the film is: how far the last star's end has gone (0 till it starts), and this one's beginning. */
type Film = { ending: boolean; nova: number; birth: number };

/** The film of this visit: how the last one went, if this is the visit that lit the next; then the next one's beginning. */
function filmOf(d: StarNow) {
    const lit = d.did === "lit";
    const film: Film = { ending: lit && d.dead.length > 0, nova: 1e-4, birth: lit ? 0 : 1 };
    const run = gsap.timeline();
    if (film.ending) run.to(film, { nova: 1, duration: ENDING_S - 1.2, ease: "none" }, 1.2).set(film, { ending: false });
    if (lit) run.to(film, { birth: 1, duration: BIRTH_S, ease: "sine.inOut" });
    if (isCalm()) run.progress(1);
    return { film, run };
}

/** What to paint, that far into it. */
function lookAt(d: StarNow, film: Film, now: number, wide: boolean): Look {
    const base = { x: wide ? 0.66 : 0.5, y: wide ? 0.5 : 0.46, violent: 0, after: AFTER["white dwarf"], failing: 0, nova: 0, birth: 1 };
    const size = (fed: number) => kindOf(fed).size * (wide ? 0.27 : 0.17);
    const [gone] = d.dead;
    if (film.ending) return { ...base, radius: size(gone.fed), glow: kindOf(gone.fed).glow, failing: 1, nova: film.nova, violent: VIOLENT[gone.end], after: AFTER[gone.end] };
    if (!d.star) return { ...base, radius: 0.1, glow: [1, 0.5, 0.3], birth: 0 };
    return { ...base, radius: size(d.star.fed), glow: kindOf(d.star.fed).glow, failing: failing(d.star, now), birth: film.birth };
}

function usePainting(data: StarNow | null) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [cannot, setCannot] = useState(false);
    useEffect(() => {
        const cv = canvas.current;
        if (!cv || !data) return;
        const calm = isCalm();
        // (painted once when it's to hold still, so again once the Sun's picture is in)
        const painter = makePainter(cv, () => calm && step());
        if (!painter) return setCannot(true);
        const { film, run } = filmOf(data);
        const [t0, ahead] = [performance.now(), data.now - Date.now()];
        const step = () => {
            painter.paint(lookAt(data, film, Date.now() + ahead, cv.clientWidth > 900), calm ? 20 : 20 + (performance.now() - t0) / 1000);
        };
        step();
        const undo = calm ? () => {} : onBeat(step);
        // (and at every change of the window's size)
        const sized = calm ? new ResizeObserver(step) : null;
        sized?.observe(cv);
        return () => {
            undo();
            sized?.disconnect();
            run.kill();
            painter.dispose();
        };
    }, [data]);
    return { canvas, cannot };
}

const whole = new Intl.NumberFormat("en-US");
const a = (name: string) => `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`;
const people = (n: number) => `${n} ${n === 1 ? "visitor" : "visitors"}`;
const day = (t: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(t);

/** A number that counts up to what it is. (Read out, it's only ever what it is.) */
function Counted({ to }: { to: number }) {
    const box = useRef<HTMLSpanElement>(null);
    useMotion(
        box,
        (el) => {
            const n = { now: 0 };
            gsap.to(n, { now: to, duration: 1.6, ease: "power2.out", snap: { now: 10 }, onUpdate: () => (el.textContent = whole.format(n.now)) });
        },
        to,
    );
    return (
        <>
            <span ref={box} aria-hidden>
                {whole.format(to)}
            </span>
            <span className="sr-only">{whole.format(to)}</span>
        </>
    );
}

function Said({ d, now }: { d: StarNow; now: number }) {
    const { star, did } = d;
    if (!star || isOut(star, now)) return <p className="text-lg leading-snug text-neutral-200">It has gone out. Nobody came for three days. The next visitor lights another.</p>;
    const kind = kindOf(star.fed);
    const yours = { lit: "You lit it, just now.", fed: "Your visit has just fed it.", already: "Your visit today is in it.", none: isOwnVisit() ? "Your own visits don't count, Miit." : "" }[did ?? "none"];
    return (
        <>
            <p className="text-lg leading-snug text-neutral-100">
                {did === "lit" && d.dead[0] ? `Star ${d.dead[0].n} went out: nobody came for three days. ` : ""}
                This is star {star.n}, {a(kind.name)}. {now - star.born < 60_000 ? "" : `${people(star.fed)} ${star.fed === 1 ? "has" : "have"} kept it going for ${lasting(now - star.born)}. `}{yours}
            </p>
            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
                <div>
                    <dt className="text-sm text-neutral-400">Left, if nobody else comes</dt>
                    <dd className={`mt-0.5 font-display text-2xl font-bold tabular-nums ${failing(star, now) > 0 ? "text-orange-300" : "text-white"}`}>{lasting(diesAt(star) - now)}</dd>
                </div>
                <div>
                    <dt className="text-sm text-neutral-400">Its surface</dt>
                    <dd className="mt-0.5 font-display text-2xl font-bold tabular-nums"><Counted to={Math.round(kind.kelvin / 10) * 10} /> K</dd>
                </div>
            </dl>
            {kind.next && <p className="mt-5 text-[15px] text-neutral-300">{kind.next.more} more {kind.next.more === 1 ? "visitor" : "visitors"} and it&apos;s {a(kind.next.name)}.</p>}
        </>
    );
}

function Before({ dead }: { dead: Dead[] }) {
    const list = useRef<HTMLUListElement>(null);
    useScrollIn(list, "li");
    return (
        <section aria-labelledby="before" className="relative mx-auto max-w-6xl px-5 pb-24 pt-14 md:px-8">
            <h2 id="before" className="font-display text-3xl font-bold tracking-tight">
                The ones before it
            </h2>
            {dead.length ? (
                <ul ref={list} className="mt-6 divide-y divide-white/10 border-y border-white/10">
                    {dead.map((s) => (
                        <li key={s.n} className="flex flex-wrap items-baseline gap-x-6 gap-y-1 py-4">
                            <span className="w-20 font-display text-lg font-bold">Star {s.n}</span>
                            <span className="text-neutral-200">
                                {people(s.fed)}, {lasting(s.died - s.born)}. It ended as a {s.end}.
                            </span>
                            <span className="text-sm text-neutral-400 sm:ml-auto">
                                {day(s.born)} to {day(s.died)}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-3 text-neutral-400">None yet: this is the first.</p>
            )}
        </section>
    );
}

export function VisitorsStar() {
    const [data, setData] = useState<StarNow | null>(null);
    const [down, setDown] = useState(false);
    const [now, setNow] = useState(0);
    const { canvas, cannot } = usePainting(data);
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    useEffect(() => {
        let ahead = 0;
        void visitStar().then((d) => {
            if (!d) return setDown(true);
            ahead = d.now - Date.now();
            setNow(d.now);
            setData(d);
        });
        const id = window.setInterval(() => setNow((n) => (n ? Date.now() + ahead : 0)), 1000);
        return () => window.clearInterval(id);
    }, []);
    const star: Star | null = data?.star ?? null;
    return (
        <>
            <div ref={page} className="relative min-h-[max(100dvh,640px)] overflow-hidden">
                <div aria-hidden className="absolute inset-0 bg-[url(/arcade/sky.webp)] bg-[length:max(230vw,2600px)_auto] bg-[position:62%_40%] opacity-60" />
                <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
                {cannot && star && <div aria-hidden className="absolute left-1/2 top-1/2 h-60 w-60 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, #fff, rgb(${kindOf(star.fed).glow.map((v) => Math.round(v ** 0.45 * 255))}) 60%, transparent 71%)` }} />}
                <div className="relative flex min-h-[max(100dvh,640px)] max-w-lg flex-col px-5 py-7 [text-shadow:0_1px_10px_#000] md:px-8 lg:py-9">
                    <HomeLink className="text-sm text-neutral-300 transition-colors hover:text-teal-200" />
                    <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.2rem,4.8vw,3.9rem)] font-bold leading-[0.98] tracking-tight">Kept alive by visitors</h1>
                    <p data-enter className="mt-3 max-w-md text-base leading-snug text-neutral-300">Everyone who comes to this site feeds one star, once a day each. If nobody comes for three days, it dies, for good.</p>
                    <div role="status" data-enter className="mt-auto pt-[46vh] lg:pt-10">
                        {data && now ? <Said d={data} now={now} /> : <p className="text-lg text-neutral-300">{down ? "Too cloudy to see it just now. Try again in a moment." : "Finding it."}</p>}
                    </div>
                </div>
            </div>
            {data && <Before dead={data.dead} />}
        </>
    );
}
