"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cubicBezier } from "framer-motion";
import { onBeat } from "@/lib/calm";

// A small endless loop (a pulse, a glow, a flame) on the page's shared rhythm
// (lib/calm.ts), and only while it's on the screen: one of these on its own used
// to keep the whole window being redrawn at full speed.

type Frames = { scale?: number[]; scaleX?: number[]; scaleY?: number[]; y?: number[]; rotate?: number[]; opacity?: number[]; /** in % of what it's in */ top?: number[] };
type Loop = {
    frames: Frames;
    /** Seconds for one pass. */
    duration: number;
    delay?: number;
    /** Its opacity until the delay has passed, where that isn't the first frame's. */
    before?: number;
    /** Back and forth, rather than from the start again. */
    mirror?: boolean;
    /** The curve between two frames; ease in and out by default. */
    ease?: [number, number, number, number];
};

const at = (list: number[], p: number, ease: (n: number) => number) => {
    const k = Math.min(list.length - 2, Math.floor(p * (list.length - 1)));
    return list[k] + (list[k + 1] - list[k]) * ease(p * (list.length - 1) - k);
};

/** Runs the loop on `ref`'s element, by its style, while `on` and in view. */
export function useCalmLoop(ref: React.RefObject<Element | null>, loop: Loop, on = true) {
    const latest = useRef(loop);
    latest.current = loop;
    useEffect(() => {
        const el = ref.current as (HTMLElement | SVGElement) | null;
        if (!el || !on) return;
        const { duration, delay = 0, before, mirror, ease = [0.42, 0, 0.58, 1] } = latest.current;
        const curve = cubicBezier(...ease);
        const start = performance.now() + delay * 1000;
        const draw = (now: number) => {
            const { frames } = latest.current;
            const passes = Math.max(0, now - start) / 1000 / duration;
            const p = mirror && Math.floor(passes) % 2 ? 1 - (passes % 1) : passes % 1;
            const move: string[] = [];
            if (frames.y) move.push(`translateY(${at(frames.y, p, curve).toFixed(3)}px)`);
            if (frames.scale) move.push(`scale(${at(frames.scale, p, curve).toFixed(3)})`);
            if (frames.scaleX) move.push(`scaleX(${at(frames.scaleX, p, curve).toFixed(3)})`);
            if (frames.scaleY) move.push(`scaleY(${at(frames.scaleY, p, curve).toFixed(3)})`);
            if (frames.rotate) move.push(`rotate(${at(frames.rotate, p, curve).toFixed(3)}deg)`);
            if (move.length) el.style.transform = move.join(" ");
            if (frames.top) el.style.top = `${at(frames.top, p, curve).toFixed(3)}%`;
            if (frames.opacity) el.style.opacity = now < start && before !== undefined ? String(before) : at(frames.opacity, p, curve).toFixed(3);
        };
        draw(start);
        let stop: (() => void) | null = null;
        const io = new IntersectionObserver(([e]) => {
            if (e.isIntersecting && !stop) stop = onBeat(draw);
            else if (!e.isIntersecting && stop) {
                stop();
                stop = null;
            }
        });
        io.observe(el);
        return () => {
            io.disconnect();
            stop?.();
            // back to rest
            const { frames } = latest.current;
            if (frames.y || frames.scale || frames.scaleX || frames.scaleY || frames.rotate) el.style.transform = "";
        };
    }, [ref, on]);
}

/** Tailwind's animate-pulse, on the shared rhythm. */
const PULSE: Loop = { frames: { opacity: [1, 0.5, 1] }, duration: 2, ease: [0.4, 0, 0.6, 1] };

export function CalmLoop({ className, style, on, children, ...loop }: Partial<Loop> & { className?: string; style?: CSSProperties; on?: boolean; children?: ReactNode }) {
    const ref = useRef<HTMLSpanElement>(null);
    useCalmLoop(ref, { ...PULSE, ...loop }, on);
    return (
        <span ref={ref} aria-hidden className={className} style={style}>
            {children}
        </span>
    );
}
