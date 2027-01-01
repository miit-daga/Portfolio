"use client";
import { useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { gsap, isCalm } from "@/lib/motion";
import { altOf, azOf, bodyAt, later, through, type SkyNow } from "@/lib/telescope";
import { makeAim, takeHold, type Aim } from "./aim";
import { drawFigures, drawHorizon, drawRing, drawThings, inRing, loadPictures, type Chart } from "./chart";
import { makeSky } from "./paint";
import { thingsAt, type Names, type Star, type Thing } from "./things";

// The sky of one moment (birthday.tsx), kept drawn as the view is turned about.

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
/** What the loop looks at, and React needn't: the latest of each. */
type Live = { sky: SkyNow | null; names: Names | null; mark?: Star | null; things: Thing[]; shown: boolean };

/** The constellations' figures and names. (Without them the sky is still the sky.) */
function useNames(live: React.RefObject<Live>, film: Film) {
    useEffect(() => {
        void ask<Names>("/sky/names.json").then((n) => {
            live.current.names = n;
            gsap.to(film, { figures: 1, duration: isCalm() ? 0 : 2.5, delay: 0.8 });
        }, () => {});
    }, [live, film]);
}

type Drawing = { cv: HTMLCanvasElement; over: HTMLCanvasElement; aim: Aim; film: Film; live: Live };

/** Draws it, for as long as it's there. Returns its undo. */
function keepDrawing({ cv, over, aim, film, live }: Drawing) {
    const g = over.getContext("2d");
    if (!g) return;
    let fresh = true; // (something has come in, and it's to be drawn whether or not it's moving)
    const [painter, pictures] = [makeSky(cv, () => (fresh = true)), loadPictures(() => (fresh = true))];
    const font = getComputedStyle(document.body).fontFamily;
    const degrees = () => (over.clientWidth < over.clientHeight ? HEIGHT.phone : HEIGHT.wide);
    const letGo = takeHold(over, aim, degrees);
    let was: string | null = null;
    let drawn: unknown[] = [];

    /** The canvas made ready, and how the sky is seen on it `hours` from when it was looked up. */
    const look = (sky: SkyNow, hours: number): Chart => {
        const [w, h, k] = [over.clientWidth, over.clientHeight, Math.min(window.devicePixelRatio || 1, 2)];
        if (over.width !== Math.round(w * k) || over.height !== Math.round(h * k)) Object.assign(over, { width: Math.round(w * k), height: Math.round(h * k) });
        g.setTransform(k, 0, 0, k, 0, 0);
        g.clearRect(0, 0, w, h);
        return { g, turn: later(sky.turn, hours), font, basis: aim.view(), view: { w, h, slope: Math.tan((degrees() * Math.PI) / 360) } };
    };
    /** The ring closes on what's come into it, and opens again. */
    const close = (thing: Thing | null) => {
        const id = thing?.id ?? null;
        if (id === was) return;
        was = id;
        gsap.to(film, { ring: thing ? 1 : 0, duration: 0.45, ease: "back.out(2)", overwrite: "auto" });
    };
    const step = (now: number) => {
        const { sky, names, mark, shown } = live;
        if (!sky || !shown) return;
        const { hours } = film;
        // (with reduced motion nothing twinkles: only what's changed is worth drawing again)
        const latest = [sky, names, mark, hours, film.figures, film.ring, aim.cam.az, aim.cam.alt, over.clientWidth, over.clientHeight];
        if (isCalm() && !fresh && latest.every((v, i) => v === drawn[i])) return;
        drawn = latest;
        const c = look(sky, hours);
        painter?.paint({ basis: c.basis, turn: c.turn, slope: c.view.slope, seconds: isCalm() ? 0 : now / 1000 });
        fresh = false;
        live.things = thingsAt(sky, c.turn, hours, { names, mark });
        if (names) drawFigures(c, names, film.figures);
        drawHorizon(c);
        drawThings(c, live.things, pictures);
        drawRing(c, film);
        close(inRing(live.things, c.basis.ahead));
    };
    const stop = onBeat(step, () => live.shown && (fresh || aim.lively() || gsap.isTweening(film)));
    return () => {
        stop();
        letGo();
        aim.stop();
        gsap.killTweensOf(film);
        painter?.dispose();
    };
}

/** `given`: the sky to show, and stay at (null till there is one). `shown`: whether it can be seen. */
export function useSky(given: SkyNow | null, shown: boolean) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const chart = useRef<HTMLCanvasElement>(null);
    const [aim] = useState<Aim>(makeAim);
    const [film] = useState<Film>(() => ({ hours: 0, ring: 0, figures: 0 }));
    const live = useRef<Live>({ sky: null, names: null, things: [], shown: false });
    useNames(live, film);
    useEffect(() => {
        live.current.shown = shown;
    }, [shown]);
    useEffect(() => {
        if (!given) return;
        live.current.sky = given;
        const to = bestOf(given) ?? { az: 180, alt: 35 };
        aim.goTo(to.az, to.alt);
    }, [given, aim]);
    useEffect(() => {
        if (canvas.current && chart.current) return keepDrawing({ cv: canvas.current, over: chart.current, aim, film, live: live.current });
    }, [aim, film]);

    /** Points a star out, from now on. */
    const mark = (s: Star | null) => {
        live.current.mark = s;
    };
    return { canvas, chart, aim, film, mark };
}
