"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { gsap, isCalm } from "@/lib/motion";
import { PROBE, PROBE_WAY, TILE, WORLDS, flight, lightTakes, metresOut, nextStarKm, onMap, outFrom, yearOf, zoomFor, type LatLon, type Size, type View } from "@/lib/neighbourhood";
import { inReach, takeHold } from "./hand";
import { toldOf, type Sky } from "./orbits";
import { dots, keepDrawn, screenOf, type Kept } from "./stage";
import type { Screen } from "./tiles";

// Where the map is looked at from: for whichever planet is told of, from far enough to see
// its way round the Sun whole. It sets off as soon as it's asked, and if it's asked again
// on the way, it goes on from wherever it has got to.

/** From where one of them, from the Sun (0) to the next star, is seen whole. */
function viewOf(sky: Pick<Sky, "sun" | "size" | "at">, s: Screen): View {
    const room = Math.min(s.w - s.cx, s.cx, s.cy, s.h - s.cy) * 0.8;
    const star = sky.at > WORLDS.length;
    const metres = star ? nextStarKm(sky.size) * 1000 : metresOut(WORLDS[Math.max(sky.at, 2) - 1], sky.size);
    const z = zoomFor(metres, room * (star ? 0.75 : 1), sky.sun.lat); // (a star too far off is held at the farthest)
    return { ...onMap(sky.sun), z: inReach(z) };
}

/** What's seen on the way from one view to another, and where it ends. */
function along(from: View, to: View, s: Screen) {
    const way = flight(from, to, s.w);
    const many = Math.min(9, Math.ceil(way.far * 2.5));
    return Array.from({ length: many + 1 }, (_, i) => way.at((i + 1) / (many + 1)));
}

/** Sets off for a view, from wherever it is. */
function setOff(kept: Kept, to: View, s: Screen) {
    const under = !!kept.trip?.isActive();
    kept.trip?.kill();
    const way = flight({ ...kept.view }, to, s.w);
    if (isCalm()) return void Object.assign(kept.view, to);
    if (way.far < 1e-4) return;
    const on = { t: 0 };
    // (already moving, it doesn't stop to start again)
    kept.trip = gsap.to(on, { t: 1, duration: 0.8 + Math.min(2.6, way.far * 0.42), ease: under ? "power2.out" : "power2.inOut", onUpdate: () => void Object.assign(kept.view, way.at(on.t)) });
}

/** Takes the Sun there: across the map if that's on the screen, at once if it isn't. */
function moveSun(kept: Kept, sun: LatLon, s: Screen) {
    const [a, b] = [onMap(kept.sky.sun), onMap(sun)];
    const far = Math.hypot(a.x - b.x, a.y - b.y) * TILE * 2 ** kept.view.z > s.w;
    gsap.to(kept.sky.sun, { ...sun, duration: isCalm() || far ? 0 : 0.9, ease: "power2.inOut", overwrite: true });
}

/** Where the one told of stands today; null for the Sun, the next star, and until it's known. */
function standing({ sun, size, at }: Telling, angles: Record<string, number>): LatLon | null {
    const w = WORLDS[at - 1];
    const way = w && (w.name === PROBE ? PROBE_WAY : angles[w.name]);
    return way === undefined ? null : outFrom(sun, metresOut(w, size), way);
}
const LIGHT_S = 7; // for light to get to any of them, on the page

/** Sends light out from the Sun to the one told of; `onWay` hears how long it has really been going, in seconds. */
function lightOut(kept: Kept, onWay: (seconds: number, there: boolean) => void) {
    const { sky } = kept;
    const all = lightTakes(toldOf(sky), sky.size);
    if (isCalm()) return onWay(all, true);
    const there = () => {
        sky.light = 0;
        kept.news = true;
        onWay(all, true);
    };
    gsap.killTweensOf(sky, "light");
    gsap.fromTo(sky, { light: 0 }, { light: 1, duration: LIGHT_S, ease: "none", onUpdate: () => onWay(all * sky.light, false), onComplete: there });
}

const ROUND_S = 9; // for the one told of to go once round, set moving
const worldAt = (at: number) => WORLDS[Math.max(3, Math.min(WORLDS.length - 1, at)) - 1]; // (past Neptune, as at Neptune)

/** They come round to where they stand today, from some way back. */
function windTo(kept: Kept, at: number) {
    const { sky } = kept;
    gsap.killTweensOf(sky, "days");
    if (isCalm()) return void (sky.days = 0);
    gsap.fromTo(sky, { days: sky.days || -yearOf(worldAt(at)) * 0.45 }, { days: 0, duration: 2.6, ease: "power3.out" });
}
/** Lets the years run, or brings them back to today. `onDay` hears how far on it is. */
function setMoving(kept: Kept, on: boolean, onDay: (days: number) => void) {
    const { sky } = kept;
    gsap.killTweensOf(sky, "days");
    const day = () => onDay(sky.days);
    const long = 400;
    if (on) gsap.to(sky, { days: sky.days + yearOf(worldAt(sky.at)) * long, duration: ROUND_S * long, ease: "none", onUpdate: day });
    else gsap.to(sky, { days: 0, duration: isCalm() ? 0 : 1.6, ease: "power3.inOut", onUpdate: day });
}

export type Telling = { sun: LatLon; size: Size; at: number };

export function useMap({ sun, size, at }: Telling, angles: Record<string, number>, onPlace: (p: LatLon) => void) {
    const under = useRef<HTMLCanvasElement>(null);
    const over = useRef<HTMLCanvasElement>(null);
    const [kept] = useState<Kept>(() => ({ sky: { sun: { ...sun }, size, angles, at, glow: 0, light: 0, days: 0, pace: 0 }, view: { ...onMap(sun), z: 12 }, trip: null, hand: false, news: true, near: () => [], door: null }));
    const [door, setDoor] = useState<string | null>(null);
    const drawn = useRef<ReturnType<typeof keepDrawn>>(null);
    const place = useRef(onPlace);
    place.current = onPlace;
    const running = useRef(false); // (the years)
    useEffect(() => {
        const [a, b] = [under.current, over.current];
        if (!a || !b) return;
        drawn.current = keepDrawn(a, b, kept);
        const onHold = (held: boolean) => {
            kept.trip?.kill();
            kept.hand = held;
        };
        const letGo = takeHold(b, { view: kept.view, screen: () => screenOf(a), onHold, onPlace: (p) => place.current(p) });
        return () => {
            letGo();
            drawn.current?.stop();
            kept.trip?.kill();
            [kept.sky, kept.sky.sun].forEach((o) => gsap.killTweensOf(o));
        };
    }, [kept]);
    useEffect(() => {
        kept.sky.angles = { ...angles, [PROBE]: PROBE_WAY };
        kept.news = true;
        // (directions that arrive while the years run leave them running)
        if (!running.current) windTo(kept, kept.sky.at);
    }, [kept, angles]);
    const stands = useMemo(() => standing({ sun, size, at }, angles), [sun, size, at, angles]);
    useEffect(() => {
        setDoor(null);
        kept.door = stands && { at: stands, tell: setDoor };
        kept.news = true;
    }, [kept, stands]);
    useEffect(() => {
        const cv = under.current;
        if (!cv) return;
        const s = screenOf(cv);
        const to = viewOf({ sun, size, at }, s);
        Object.assign(kept.sky, { size, at, light: 0 });
        // (the next one out, and the one before, are made ready while it rests; and the world, for flying over)
        const world = { ...onMap(sun), z: 2.5 };
        kept.near = (now) => [world, ...[at + 1, at - 1].filter((n) => n >= 0 && n <= WORLDS.length + 1).flatMap((n) => along(viewOf({ sun, size, at }, now), viewOf({ sun, size, at: n }, now), now))];
        drawn.current?.want(along({ ...kept.view }, to, s), { view: to, screen: s, k: dots() });
        moveSun(kept, sun, s);
        gsap.fromTo(kept.sky, { glow: 0 }, { glow: 1, duration: 0.7, delay: isCalm() ? 0 : 0.4, ease: "power2.out", overwrite: true });
        setOff(kept, to, s);
        running.current = false;
        windTo(kept, at);
        kept.news = true;
    }, [kept, sun, size, at]);
    return { under, over, door, stands, sendLight: (onWay: Parameters<typeof lightOut>[1]) => lightOut(kept, onWay), setMoving: (on: boolean, onDay: (days: number) => void) => {
        running.current = on;
        setMoving(kept, on, onDay);
    } };
}
