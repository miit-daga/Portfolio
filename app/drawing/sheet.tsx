"use client";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, type Ref, type RefObject } from "react";
import type { Line } from "@/lib/drawing";
import { gsap, isCalm } from "@/lib/motion";
import { blank, drawInk, inked, type Inked } from "./ink";

// A month's lines on its paper. They go on in the order they were drawn: the dry ones on
// one canvas, the one being drawn on another above it.

export type SheetHand = { /** draws it all again from the first line */ replay: () => void };
type Props = { lines: Line[]; month: string; /** how long its first showing takes, in seconds */ first: number; ref?: Ref<SheetHand>; className?: string };

const howLong = (n: number) => Math.min(24, 1.5 + n * 0.5);

/** When it becomes wider or narrower than it was, not when it's first there. */
function useWhenResized(of: RefObject<HTMLElement | null>, then: () => void) {
    useEffect(() => {
        const el = of.current;
        if (!el) return;
        let was = el.clientWidth;
        const seen = new ResizeObserver(() => {
            if (el.clientWidth === was) return;
            was = el.clientWidth;
            then();
        });
        seen.observe(el);
        return () => seen.disconnect();
    }, [of, then]);
}

export function Sheet({ lines, month, first, ref, className = "" }: Props) {
    const dry = useRef<HTMLCanvasElement>(null);
    const fresh = useRef<HTMLCanvasElement>(null);
    const all = useMemo(() => lines.map((l) => inked(l, month)), [lines, month]);
    const latest = useRef(all);
    const shown = useRef({ upTo: 0 });
    /** Draws on till `upTo`: 3.5 is three lines and half of the fourth. */
    const show = useCallback((was: number, upTo: number) => {
        const [a, b] = [dry.current?.getContext("2d"), fresh.current?.getContext("2d")];
        if (!a || !b) return;
        const on: Inked[] = latest.current;
        for (let i = Math.floor(was); i < Math.floor(upTo); i++) if (on[i]) drawInk(a, on[i]);
        b.clearRect(0, 0, b.canvas.width, b.canvas.height);
        const next = on[Math.floor(upTo)];
        if (next) drawInk(b, next, upTo % 1);
    }, []);
    const run = useCallback((from: number, seconds: number) => {
        const s = shown.current;
        gsap.killTweensOf(s);
        const to = latest.current.length;
        let was = from;
        s.upTo = from;
        const step = () => {
            show(was, s.upTo);
            was = Math.floor(s.upTo);
        };
        gsap.to(s, { upTo: to, duration: isCalm() ? 0 : seconds, ease: "none", onUpdate: step, onComplete: step });
    }, [show]);
    const again = useCallback((seconds: number) => {
        if (dry.current) blank(dry.current);
        if (fresh.current) blank(fresh.current);
        run(0, seconds);
    }, [run]);
    useImperativeHandle(ref, () => ({ replay: () => again(howLong(latest.current.length)) }), [again]);
    useEffect(() => {
        const before = latest.current;
        latest.current = all;
        // (one more line on the same sheet only has to be added: it's already there, wet, under the pen)
        const added = all.length === before.length + 1 && before.length > 0 && before[0].line.id === all[0].line.id;
        if (added && shown.current.upTo >= before.length) run(before.length, 0.01);
        else again(first);
    }, [all, run, again, first]);
    const resized = useCallback(() => again(0.01), [again]);
    useWhenResized(dry, resized);
    useEffect(() => {
        const s = shown.current;
        return () => gsap.killTweensOf(s);
    }, []);
    return (
        <>
            <canvas ref={dry} aria-hidden className={`absolute inset-0 h-full w-full mix-blend-multiply transition-opacity duration-300 ${className}`} />
            <canvas ref={fresh} aria-hidden className="absolute inset-0 h-full w-full mix-blend-multiply" />
        </>
    );
}
