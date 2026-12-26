"use client";
import { useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { gsap, isCalm } from "@/lib/motion";
import { altOf, apart, azOf, bodyAt, later, through, type SkyNow } from "@/lib/telescope";
import { makeAim, takeHold, type Aim } from "./aim";
import { drawArrow, drawFigures, drawHorizon, drawRing, drawThings, inRing, loadPictures, sunward, type Chart } from "./chart";
import { makeSky } from "./paint";
import { thingsAt, type Names, type Star, type Thing } from "./things";

// The sky, kept going (sky.tsx): what's up there asked for every few minutes, and drawn
// from then on by the clock and by where the view points.

const HOUR_MS = 3_600_000;
const AGAIN_MS = 10 * 60_000;
const NIGHT_S = 26; // a whole day and night, let pass
// what the view opens on, if it's up: the first of these
const FIRST = ["Moon", "Jupiter", "Venus", "Saturn", "Mars"];
const HEIGHT = { phone: 72, wide: 60 }; // degrees of sky, top to bottom

async function ask<T>(url: string): Promise<T> {
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return (await r.json()) as T;
}

/** Where to look first. */
function bestOf(sky: SkyNow) {
    const up = FIRST.flatMap((n) => sky.bodies.filter((b) => b.name === n)).map((b) => through(sky.turn, bodyAt(b, 0))).find((v) => altOf(v) > 14);
    return up && { az: azOf(up), alt: Math.min(70, altOf(up)) };
}

/** What moves, outside React: it changes at every frame. */
type Film = { hours: number; ring: number; figures: number };
export type Found = { thing: Thing; sunward: number };
/** What the loop looks at, and React needn't: the latest of each. */
type Live = { /** it stays at the moment it was looked up */ still: boolean; sky: SkyNow | null; names: Names | null; mark?: Star | null; goal: string | null; things: Thing[] };

/** Looks the sky up, and again every so often. */
function useLookup(live: React.RefObject<Live>, aim: Aim, film: Film, given: SkyNow | null | undefined) {
    const [sky, setSky] = useState<SkyNow | null>(null);
    const [down, setDown] = useState(false);
    useEffect(() => {
        const look = async () => {
            try {
                const s = await ask<SkyNow>(`/api/sky${window.location.search}`);
                if (!live.current.sky) Object.assign(aim.cam, bestOf(s));
                live.current.sky = s;
                setSky(s);
                setDown(false);
            } catch {
                setDown(!live.current.sky);
            }
        };
        if (given === undefined) void look();
        // (without them the sky is still the sky)
        void ask<Names>("/sky/names.json").then((n) => {
            live.current.names = n;
            gsap.to(film, { figures: 1, duration: isCalm() ? 0 : 2.5, delay: 0.8 });
        }, () => {});
        const id = window.setInterval(() => void (document.hidden || given !== undefined || look()), AGAIN_MS);
        return () => window.clearInterval(id);
    }, [live, film, aim, given]);
    return { sky, down };
}

type Drawing = { cv: HTMLCanvasElement; over: HTMLCanvasElement; aim: Aim; film: Film; live: Live; onFound: (f: Found | null) => void; onClock: (t: number) => void };
const SECOND = 1000;

/** Draws it, for as long as it's there. Returns its undo. */
function keepDrawing({ cv, over, aim, film, live, onFound, onClock }: Drawing) {
    const g = over.getContext("2d");
    if (!g) return;
    let fresh = true; // (something has come in, and it's to be drawn whether or not it's moving)
    const [painter, pictures] = [makeSky(cv, () => (fresh = true)), loadPictures()];
    const font = getComputedStyle(document.body).fontFamily;
    const degrees = () => (over.clientWidth < over.clientHeight ? HEIGHT.phone : HEIGHT.wide);
    const letGo = takeHold(over, aim, degrees);
    let [was, told, second]: [string | null, number, number] = [null, 0, 0];

    /** The canvas made ready, and how the sky is seen on it `hours` from when it was looked up. */
    const look = (sky: SkyNow, hours: number): Chart => {
        const [w, h, k] = [over.clientWidth, over.clientHeight, Math.min(window.devicePixelRatio || 1, 2)];
        if (over.width !== Math.round(w * k) || over.height !== Math.round(h * k)) Object.assign(over, { width: Math.round(w * k), height: Math.round(h * k) });
        g.setTransform(k, 0, 0, k, 0, 0);
        g.clearRect(0, 0, w, h);
        return { g, turn: later(sky.turn, hours), font, basis: aim.view(), view: { w, h, slope: Math.tan((degrees() * Math.PI) / 360) } };
    };
    const tell = (thing: Thing | null, now: number, c: Chart) => {
        const id = thing?.id ?? null;
        if (id === was && now - told < SECOND) return;
        if (id !== was) gsap.to(film, { ring: thing ? 1 : 0, duration: 0.45, ease: "back.out(2)", overwrite: "auto" });
        [was, told] = [id, now];
        const sun = live.things.find((t) => t.kind === "sun");
        onFound(thing && { thing, sunward: sun ? sunward(thing, sun.v, c.basis) : 0 });
    };
    /** The way to what's being looked for, till it's there. */
    const lead = (c: Chart) => {
        const goal = live.things.find((t) => t.id === live.goal);
        if (!goal) return;
        drawArrow(c, goal);
        if (apart(goal.v, c.basis.ahead) > 4) return;
        live.goal = null;
        if (aim.byPhone()) navigator.vibrate?.(35);
    };
    const step = (now: number) => {
        aim.step();
        const { sky, names, mark } = live;
        if (!sky) return;
        const time = (live.still ? sky.at : Date.now()) + film.hours * HOUR_MS;
        const hours = (time - sky.at) / HOUR_MS;
        const c = look(sky, hours);
        painter?.paint({ basis: c.basis, turn: c.turn, slope: c.view.slope, seconds: isCalm() ? 0 : now / 1000 });
        fresh = false;
        live.things = thingsAt(sky, c.turn, hours, { names, mark });
        if (names) drawFigures(c, names, film.figures);
        drawHorizon(c);
        drawThings(c, live.things, pictures);
        drawRing(c, film);
        lead(c);
        tell(inRing(live.things, c.basis.ahead), now, c);
        if (Math.floor(now / SECOND) !== second || film.hours) onClock(time);
        second = Math.floor(now / SECOND);
    };
    const stop = onBeat(step, () => fresh || aim.lively() || gsap.isTweening(film));
    return () => {
        stop();
        letGo();
        aim.stop();
        gsap.killTweensOf(film);
        painter?.dispose();
    };
}

/** `given`: a sky from some other time, to stand still, in place of the one overhead (null till there is one). */
export function useSky(given?: SkyNow | null) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const chart = useRef<HTMLCanvasElement>(null);
    const [aim] = useState<Aim>(makeAim);
    const [film] = useState<Film>(() => ({ hours: 0, ring: 0, figures: 0 }));
    const live = useRef<Live>({ still: given !== undefined, sky: null, names: null, goal: null, things: [] });
    const { sky, down } = useLookup(live, aim, film, given);
    useEffect(() => {
        if (!given) return;
        live.current.sky = given;
        const to = bestOf(given) ?? { az: 180, alt: 35 };
        aim.goTo(to.az, to.alt);
    }, [given, aim]);
    const [found, setFound] = useState<Found | null>(null);
    const [clock, setClock] = useState(0);
    const [passing, setPassing] = useState(false);
    useEffect(() => {
        if (canvas.current && chart.current) return keepDrawing({ cv: canvas.current, over: chart.current, aim, film, live: live.current, onFound: setFound, onClock: setClock });
    }, [aim, film]);

    /** Points a star out, from now on. */
    const mark = (s: Star | null) => {
        live.current.mark = s;
    };
    /** Turns to something; by phone, says which way to. */
    const seek = (id: string, az: number, alt: number) => {
        live.current.goal = id;
        if (!aim.byPhone()) aim.goTo(az, alt);
    };
    /** Lets a day and a night go by, or brings back now. */
    const pass = () => {
        gsap.killTweensOf(film, "hours");
        setPassing(!passing);
        if (passing) return void gsap.to(film, { hours: 0, duration: 1.2, ease: "power2.inOut" });
        const over = () => {
            film.hours = 0;
            setPassing(false);
        };
        gsap.to(film, { hours: 24, duration: NIGHT_S, ease: "sine.inOut", onComplete: over });
    };
    return { canvas, chart, aim, film, sky, down, found, clock, passing, seek, pass, mark, things: () => live.current.things };
}
