"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { gsap, isCalm } from "@/lib/motion";
import { TILE, WORLDS, metresOut, nextStarKm, offMap, onMap, zoomFor, type LatLon, type Size } from "@/lib/neighbourhood";
import { drawSky, loadIcons, type Sky } from "./orbits";
import { makeMap, type Screen, type View } from "./street-map";

// The map, kept drawn: where it's looked at from, what's being told of, and the visitor's
// own hand on it, to move it about, look closer, or put the Sun somewhere else.

const CLOSEST = 19.6;
const FARTHEST = 1.2;
const WAIT_MS = 1100; // for the map there, before going anyway
const WIDE = 1024;

const screenOf = (cv: HTMLCanvasElement): Screen => {
    const [w, h] = [cv.clientWidth, cv.clientHeight];
    // (the words have the left of a wide screen)
    return { w, h, cx: window.innerWidth >= WIDE ? w * 0.65 : w / 2, cy: h / 2 };
};

/** From where one of them, from the Sun (0) to the next star, is seen whole. */
function viewOf(sky: Pick<Sky, "sun" | "size" | "at">, s: Screen): View {
    const room = Math.min(s.w - s.cx, s.cx, s.h / 2) * 0.8;
    const star = sky.at > WORLDS.length;
    const metres = star ? nextStarKm(sky.size) * 1000 : metresOut(WORLDS[Math.max(sky.at, 2) - 1], sky.size);
    const z = star && metres > 1.95e7 ? FARTHEST : zoomFor(metres, room * (star ? 0.75 : 1), sky.sun.lat);
    return { ...onMap(sky.sun), z: Math.max(FARTHEST, Math.min(CLOSEST, z)) };
}

type Kept = { sky: Sky; view: View; dirty: boolean; hand: boolean };

type Spot = { x: number; y: number };

/** What's under a spot of the screen, and looking closer at it (it stays where it was). */
function lens(cv: HTMLCanvasElement, kept: Kept) {
    const { view } = kept;
    const under = (p: Spot) => {
        const [s, k] = [screenOf(cv), TILE * 2 ** view.z];
        return { x: view.x + (p.x - s.cx) / k, y: view.y + (p.y - s.cy) / k };
    };
    const closer = (by: number, p: Spot) => {
        const was = under(p);
        view.z = Math.max(FARTHEST, Math.min(CLOSEST, view.z + by));
        const now = under(p);
        Object.assign(view, { x: view.x + was.x - now.x, y: view.y + was.y - now.y });
        kept.dirty = true;
    };
    return { under, closer };
}

/** The visitor's hand on the map. Returns its undo. */
function takeHold(cv: HTMLCanvasElement, kept: Kept, onPlace: (p: LatLon) => void) {
    const { view } = kept;
    const { under, closer } = lens(cv, kept);
    const fingers = new Map<number, Spot>();
    let [moved, apart] = [0, 0];
    const at = (e: PointerEvent | WheelEvent) => {
        const b = cv.getBoundingClientRect();
        return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const down = (e: PointerEvent) => {
        gsap.killTweensOf(view);
        if (!fingers.size) moved = 0;
        fingers.set(e.pointerId, at(e));
        kept.hand = true;
        cv.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        const was = fingers.get(e.pointerId);
        if (!was) return;
        const p = at(e);
        fingers.set(e.pointerId, p);
        moved += Math.hypot(p.x - was.x, p.y - was.y);
        const [a, b] = [...fingers.values()];
        if (b) {
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (apart) closer(Math.log2(d / apart), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
            apart = d;
            return;
        }
        const k = TILE * 2 ** view.z;
        Object.assign(view, { x: view.x - (p.x - was.x) / k, y: view.y - (p.y - was.y) / k });
        kept.dirty = true;
    };
    const up = (e: PointerEvent) => {
        const alone = fingers.size === 1;
        fingers.delete(e.pointerId);
        apart = 0;
        kept.hand = fingers.size > 0;
        kept.dirty = true;
        if (alone && moved < 6 && e.type === "pointerup") onPlace(offMap(under(at(e))));
    };
    const wheel = (e: WheelEvent) => {
        e.preventDefault();
        gsap.killTweensOf(view);
        closer(-Math.max(-0.5, Math.min(0.5, e.deltaY / 260)), at(e));
    };
    const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up]] as [string, EventListener][];
    heard.forEach(([n, f]) => cv.addEventListener(n, f));
    cv.addEventListener("wheel", wheel, { passive: false });
    return () => {
        heard.forEach(([n, f]) => cv.removeEventListener(n, f));
        cv.removeEventListener("wheel", wheel);
    };
}

/** Draws it, for as long as it's there. */
function keepDrawn(cv: HTMLCanvasElement, kept: Kept) {
    const g = cv.getContext("2d");
    if (!g) return null;
    const come = () => (kept.dirty = true);
    const [map, icons, font] = [makeMap(come), loadIcons(come), getComputedStyle(document.body).fontFamily];
    let asked = 0;
    const step = (now: number) => {
        const { sky, view } = kept;
        const going = gsap.isTweening(view) || gsap.isTweening(sky) || gsap.isTweening(sky.sun);
        const [w, h, k] = [cv.clientWidth, cv.clientHeight, Math.min(window.devicePixelRatio || 1, 2)];
        const fits = cv.width === Math.round(w * k) && cv.height === Math.round(h * k);
        if (fits && !kept.dirty && !going) return;
        if (!fits) Object.assign(cv, { width: Math.round(w * k), height: Math.round(h * k) });
        kept.dirty = false;
        const s = screenOf(cv);
        // (on the way somewhere, only that place has been asked for: goTo)
        if (!gsap.isTweening(view) && now - asked > 120) {
            map.want(view, s);
            asked = now;
        } else if (!gsap.isTweening(view)) kept.dirty = true;
        g.setTransform(k, 0, 0, k, 0, 0);
        map.draw(g, k, view, s);
        const taken = drawSky(g, font, sky, icons, { v: view, s });
        map.write(g, font, view, s, taken);
    };
    return { map, stop: onBeat(step, () => kept.hand || gsap.isTweening(kept.view) || gsap.isTweening(kept.sky.sun)) };
}

export type Telling = { sun: LatLon; size: Size; at: number };

export function useMap({ sun, size, at }: Telling, angles: Record<string, number>, onPlace: (p: LatLon) => void) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [kept] = useState<Kept>(() => ({ sky: { sun: { ...sun }, size, angles, at, glow: 0 }, view: { ...onMap(sun), z: 12 }, dirty: true, hand: false }));
    const drawn = useRef<ReturnType<typeof keepDrawn>>(null);
    const place = useRef(onPlace);
    place.current = onPlace;
    useEffect(() => {
        const cv = canvas.current;
        if (!cv) return;
        drawn.current = keepDrawn(cv, kept);
        const letGo = takeHold(cv, kept, (p) => place.current(p));
        return () => {
            letGo();
            drawn.current?.stop();
            [kept.view, kept.sky, kept.sky.sun].forEach((o) => gsap.killTweensOf(o));
        };
    }, [kept]);
    useEffect(() => {
        kept.sky.angles = angles;
        kept.dirty = true;
    }, [kept, angles]);
    /** To where what's told of now can be seen, once the map there has come (or it's been long enough). */
    const goTo = useCallback(async (still: () => boolean) => {
        const [cv, map] = [canvas.current, drawn.current?.map];
        if (!cv || !map) return;
        const s = screenOf(cv);
        const to = viewOf({ ...kept.sky, sun }, s);
        map.want(to, s);
        const until = performance.now() + WAIT_MS;
        while (still() && !map.ready(to, s) && performance.now() < until) await new Promise((r) => window.setTimeout(r, 60));
        if (!still()) return;
        const far = Math.abs(to.z - kept.view.z);
        gsap.to(kept.view, { ...to, duration: isCalm() ? 0 : 1.1 + Math.min(1.6, far * 0.22), ease: "power2.inOut", overwrite: true });
    }, [kept, sun]);
    useEffect(() => {
        let still = true;
        Object.assign(kept.sky, { size, at });
        kept.dirty = true;
        gsap.to(kept.sky.sun, { ...sun, duration: isCalm() ? 0 : 0.9, ease: "power2.inOut", overwrite: true });
        gsap.fromTo(kept.sky, { glow: 0 }, { glow: 1, duration: 0.7, delay: isCalm() ? 0 : 0.9, ease: "power2.out", overwrite: true });
        void goTo(() => still);
        return () => {
            still = false;
        };
    }, [kept, goTo, sun, size, at]);
    return canvas;
}
