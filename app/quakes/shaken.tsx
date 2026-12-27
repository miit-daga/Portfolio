"use client";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { onBeat } from "@/lib/calm";
import { degreesAfter } from "@/lib/earth-waves";
import { gsap, isCalm } from "@/lib/motion";
import type { Quake } from "@/lib/quakes";
import { useHand, useSize } from "@/lib/use-globe";
import { globeIn, makeGlobe, type Waves } from "./globe";
import { drawMarks, quakeAt, type Shown } from "./marks";

// The globe with the day's earthquakes on it. The one that's picked is turned to, and its
// waves go out from it, a hundred times as fast as they did.

const FAST = 100;
const [START, SLOWLY] = [{ lat: 12, lon: 110 }, 0.0035]; // degrees a millisecond, when it's left alone
type Props = { quakes: Quake[]; day: RefObject<{ upTo: number; lit: Map<string, number> }>; picked: Quake | null; home: { lat: number; lon: number; name: string }; onPick: (q: Quake) => void };

export function Shaken({ quakes, day, picked, home, onPick }: Props) {
    const [box, canvas, marks] = [useRef<HTMLDivElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];
    const size = useSize(box);
    const globe = useMemo(() => size && globeIn(size.w, size.h), [size]);
    const shown = useRef<Shown>({ quakes, upTo: 0, lit: new Map(), picked, home });
    shown.current = { ...shown.current, quakes, picked, home };
    const { over, turn, isHeld, hand } = useHand(START, globe, (p) => {
        const q = size && quakeAt(over, { ...shown.current, upTo: day.current.upTo }, size, p);
        if (q) onPick(q);
    });
    const latest = useRef({ over, turn, isHeld });
    latest.current = { over, turn, isHeld };
    const waves = useRef<(Waves & { began: number }) | null>(null);

    useEffect(() => {
        if (!picked) return;
        // (the short way round)
        const from = { ...latest.current.over };
        const by = ((((picked.lon - from.lon) % 360) + 540) % 360) - 180;
        const move = gsap.to(from, { lat: picked.lat * 0.7, lon: from.lon + by, duration: isCalm() ? 0 : 1.2, ease: "power3.inOut", onUpdate: () => latest.current.turn({ ...from }) });
        waves.current = { from: picked, push: -1, shake: -1, power: Math.max(0.14, Math.min(1, (picked.mag - 1) / 4.6)), began: performance.now() + (isCalm() ? 0 : 900) };
        return () => void move.kill();
    }, [picked]);

    useEffect(() => {
        const draw = canvas.current && makeGlobe(canvas.current);
        const g = marks.current?.getContext("2d");
        if (!draw || !g || !marks.current) return;
        const cv = marks.current;
        let [was, last] = [latest.current.over, performance.now()];
        let old = "";
        return onBeat((now) => {
            const { over: at, turn: go, isHeld: held } = latest.current;
            const w = waves.current;
            if (w) {
                const s = ((now - w.began) / 1000) * FAST;
                [w.push, w.shake] = s < 0 ? [-1, -1] : [degreesAfter("push", s), degreesAfter("shake", s)];
                if (w.shake >= 180) waves.current = null;
            } else if (!held() && !isCalm() && !shown.current.picked) go({ lat: at.lat, lon: at.lon + SLOWLY * Math.min(60, now - last) });
            last = now;
            const k = Math.min(window.devicePixelRatio || 1, 2);
            const like = `${cv.clientWidth}x${cv.clientHeight}`;
            if (at !== was || w || draw.fresh() || like !== old) draw.paint(at, waves.current);
            if (like !== old) {
                Object.assign(cv, { width: Math.round(cv.clientWidth * k), height: Math.round(cv.clientHeight * k) });
                g.setTransform(k, 0, 0, k, 0, 0);
            }
            [was, old] = [at, like];
            drawMarks(g, at, { ...shown.current, ...day.current }, now);
        }, () => !!waves.current || latest.current.isHeld());
    }, [canvas, marks, day]);
    return (
        <div ref={box} {...hand} className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing">
            <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
            <canvas ref={marks} role="img" aria-label="The Earth at night, with a dot for every earthquake of the last day" className="absolute inset-0 h-full w-full" />
        </div>
    );
}
