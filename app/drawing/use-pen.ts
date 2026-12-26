import { useEffect, useRef, type RefObject } from "react";
import { INK, SIDE, type Point } from "@/lib/drawing";

// The pen: one line, from where it's put down to where it's lifted, or till its ink runs
// out. With a mouse, a finger or a stylus; or by the arrow keys, Enter to put it down and lift it.

const STEP = 60; // of an arrow key
const ARROWS: Record<string, Point> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };

type Hand = {
    /** the line so far, and the ink left, 1 to 0; `nib` is where the pen is by the keys */
    onLine: (pts: Point[], left: number, nib: Point | null) => void;
    onLift: (pts: Point[]) => void;
};

/** A line being drawn, which stops where its ink does. */
function newLine() {
    const pts: Point[] = [];
    let used = 0;
    /** Goes on to a spot; false when the ink ran out on the way. */
    const go = (to: Point) => {
        const from = pts.at(-1);
        const far = from ? Math.hypot(to[0] - from[0], to[1] - from[1]) : 0;
        if (from && far < 3) return true;
        const part = Math.min(1, (INK - used) / (far || 1));
        pts.push(from ? [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part] : to);
        used += far * part;
        return used < INK - 1;
    };
    return { pts, go, left: () => 1 - used / INK };
}

const held = (v: number) => Math.max(0, Math.min(SIDE - 1, v));

export function usePen(paper: RefObject<HTMLElement | null>, inHand: boolean, hand: Hand) {
    const latest = useRef(hand);
    latest.current = hand;
    useEffect(() => {
        const el = paper.current;
        if (!el || !inHand) return;
        let line: ReturnType<typeof newLine> | null = null;
        let finger = -1;
        let nib: Point | null = null;
        const spot = (e: PointerEvent): Point => {
            const b = el.getBoundingClientRect();
            return [held(((e.clientX - b.left) / b.width) * SIDE), held(((e.clientY - b.top) / b.height) * SIDE)];
        };
        const lift = () => {
            const done = line;
            [line, finger] = [null, -1];
            if (done) latest.current.onLift(done.pts);
        };
        const goOn = (to: Point[]) => {
            if (!line) return;
            const some = to.every(line.go);
            latest.current.onLine(line.pts, line.left(), nib);
            if (!some) lift();
        };
        const down = (e: PointerEvent) => {
            if (line || e.button) return;
            e.preventDefault();
            el.setPointerCapture(e.pointerId);
            [line, finger, nib] = [newLine(), e.pointerId, null];
            goOn([spot(e)]);
        };
        const move = (e: PointerEvent) => {
            if (e.pointerId !== finger) return;
            const all = e.getCoalescedEvents?.() ?? [];
            goOn((all.length ? all : [e]).map(spot));
        };
        const up = (e: PointerEvent) => e.pointerId === finger && lift();
        const key = (e: KeyboardEvent) => {
            const by = ARROWS[e.key];
            if (!by && e.key !== "Enter") return;
            e.preventDefault();
            nib ??= [SIDE / 2, SIDE / 2];
            if (by) nib = [held(nib[0] + by[0]), held(nib[1] + by[1])];
            else if (line) return lift();
            else line = newLine();
            if (line) goOn([nib]);
            else latest.current.onLine([], 1, nib);
        };
        const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["keydown", key]] as [string, EventListener][];
        heard.forEach(([n, f]) => el.addEventListener(n, f));
        return () => heard.forEach(([n, f]) => el.removeEventListener(n, f));
    }, [paper, inHand]);
}
