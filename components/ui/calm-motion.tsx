"use client";
import { useLayoutEffect, useRef, type ReactNode, type SVGProps } from "react";
import { cubicBezier } from "framer-motion";
import { onBeat } from "@/lib/calm";

// SVG shapes that loop, for the drawings on the paper cards (visual-abstract.tsx).
// Written as framer's motion.circle and the rest are, and moving just as they do (its
// times, eases, delays and colour mixing), but drawn on the page's shared rhythm
// (lib/calm.ts), 30 times a second: framer redraws each of a card's forty or so
// pieces on every frame the screen has.
//
// Only what those drawings use: `animate` is either a list of frames, looped for
// ever, or a plain value, set as it is.

type Value = number | string;
type Values = Record<string, Value | readonly Value[]>;
type Timing = { duration?: number; delay?: number; times?: readonly number[]; repeat?: number; repeatDelay?: number; ease?: "linear" | "easeInOut" | "easeOut" };
type Moving<T> = Omit<T, "ref" | "x" | "y"> & { x?: number; y?: number; initial?: Values | false; animate: Values; transition?: Timing; children?: ReactNode };

const EASES = { linear: (p: number) => p, easeInOut: cubicBezier(0.42, 0, 0.58, 1), easeOut: cubicBezier(0, 0, 0.58, 1) };

// "rgba(1,2,3,0.4)" or "#a78bfa", as numbers
const colour = (s: string): number[] | null => {
    if (s[0] === "#") return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(1);
    const m = /^rgba?\(([^)]+)\)$/.exec(s);
    return m ? m[1].split(",").map(Number) : null;
};

/** The value between two frames. */
function between(a: Value, b: Value): (k: number) => Value {
    if (typeof a === "number" && typeof b === "number") return (k) => a + (b - a) * k;
    if (a === b) return () => a;
    const [p, q] = [colour(String(a)), colour(String(b))];
    if (p && q) {
        const mix = (i: number, k: number) => Math.round(Math.sqrt(Math.max(0, k * (q[i] ** 2 - p[i] ** 2) + p[i] ** 2)));
        return (k) => `rgba(${mix(0, k)}, ${mix(1, k)}, ${mix(2, k)}, ${+((p[3] ?? 1) + ((q[3] ?? 1) - (p[3] ?? 1)) * k).toFixed(4)})`;
    }
    // a path: its numbers, one by one
    const from = String(a).split(/(-?[\d.]+)/);
    const to = String(b).split(/(-?[\d.]+)/);
    return (k) => from.map((s, i) => (i % 2 ? +(+s + (+to[i] - +s) * k).toFixed(3) : s)).join("");
}

function loop(frames: readonly Value[], t: Timing) {
    const n = frames.length;
    const times = t.times?.length === n ? t.times : frames.map((_, i) => i / (n - 1));
    const ease = EASES[t.ease ?? "easeOut"];
    const steps = frames.slice(1).map((f, i) => between(frames[i], f));
    return (p: number) => {
        let i = 0;
        while (i < n - 2 && p > times[i + 1]) i++;
        const span = times[i + 1] - times[i];
        const k = span > 0 ? Math.max(0, Math.min(1, (p - times[i]) / span)) : 1;
        return steps[i](ease(k));
    };
}

function set(el: SVGElement, now: Record<string, Value>) {
    for (const [key, v] of Object.entries(now)) {
        if (key === "x" || key === "y") continue;
        const text = typeof v === "number" ? String(+v.toFixed(4)) : v;
        if (key === "pathLength") {
            el.setAttribute("pathLength", "1");
            el.setAttribute("stroke-dashoffset", "0px");
            el.setAttribute("stroke-dasharray", `${text}px 1px`);
        } else el.setAttribute(key, text);
    }
    // (moved, as framer moves them, not placed)
    if ("x" in now || "y" in now) el.setAttribute("transform", `translate(${+(+(now.x ?? 0)).toFixed(3)} ${+(+(now.y ?? 0)).toFixed(3)})`);
}

function shape<K extends "circle" | "rect" | "line" | "path" | "text" | "g">(Tag: K) {
    return function Shape({ initial: _, animate, transition = {}, children, ...rest }: Moving<SVGProps<SVGElement>>) {
        const ref = useRef<SVGElement>(null);
        const key = JSON.stringify([animate, transition]);
        useLayoutEffect(() => {
            const el = ref.current;
            if (!el) return;
            const [values, t] = JSON.parse(key) as [Values, Timing];
            const still: Record<string, Value> = {};
            const moving: [string, (p: number) => Value][] = [];
            for (const [name, v] of Object.entries(values)) {
                if (Array.isArray(v)) moving.push([name, loop(v, t)]);
                else still[name] = v as Value;
            }
            const duration = t.duration ?? 0.3;
            const round = duration + (t.repeatDelay ?? 0);
            const start = performance.now() + (t.delay ?? 0) * 1000;
            const draw = (now: number) => {
                const p = Math.min(1, ((Math.max(0, now - start) / 1000) % round) / duration);
                const all = { ...still };
                for (const [name, at] of moving) all[name] = at(p);
                set(el, all);
            };
            draw(performance.now());
            return moving.length ? onBeat(draw) : undefined;
        }, [key]);
        const Any = Tag as unknown as React.ElementType;
        return (
            <Any ref={ref} {...rest}>
                {children}
            </Any>
        );
    };
}

export const calm = { circle: shape("circle"), rect: shape("rect"), line: shape("line"), path: shape("path"), text: shape("text"), g: shape("g") };
