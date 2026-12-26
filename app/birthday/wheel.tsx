"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { meantBy } from "@/lib/birthday";
import { gsap, isCalm } from "@/lib/motion";

// A dial, turned by dragging or flicking it, by the wheel, by pressing a reading, by the
// arrow keys, or by typing what it should say. It always comes to rest on one of them.

export const ROW = 38; // px from one reading to the next
const SEEN = 3; // readings above and below the one that's set
const TURN = 21; // degrees round the drum from one to the next
const TYPING_MS = 1100;
const clamp = gsap.utils.clamp;

type WheelProps = { label: string; readings: string[]; at: number; onTurn: (i: number) => void; className?: string };

/** Where the dial has turned to, and what turns it. */
function useTurning({ readings, at, onTurn }: WheelProps, drum: React.RefObject<HTMLDivElement | null>) {
    const [pos] = useState(() => ({ p: at }));
    const [mid, setMid] = useState(at);
    const last = readings.length - 1;
    const lay = useCallback(() => {
        for (const el of drum.current?.querySelectorAll<HTMLElement>("[data-i]") ?? []) {
            const off = Number(el.dataset.i) - pos.p;
            const near = Math.max(0, 1 - Math.abs(off));
            el.style.transform = `rotateX(${-off * TURN}deg) translateZ(${ROW * 2.7}px) scale(${1 + 0.28 * near})`;
            el.style.opacity = String(clamp(0, 1, 1 - Math.abs(off) * 0.3));
            el.style.color = near > 0.5 ? "#fde68a" : "";
        }
    }, [drum, pos]);
    const move = useCallback(
        (p: number) => {
            pos.p = clamp(0, last, p);
            lay();
            setMid(Math.round(pos.p));
        },
        [pos, last, lay],
    );
    /** Turns it to a reading, and that's what it's set to. */
    const settle = useCallback(
        (to: number, seconds = 0.45) => {
            const i = clamp(0, last, Math.round(to));
            gsap.to(pos, { p: i, duration: isCalm() ? 0 : seconds, ease: "power3.out", overwrite: true, onUpdate: () => move(pos.p), onComplete: () => move(i) });
            onTurn(i);
        },
        [pos, last, move, onTurn],
    );
    useLayoutEffect(lay, [lay, mid, readings]);
    // (set from outside: a month with fewer days, say)
    useEffect(() => {
        if (Math.round(pos.p) !== at && !gsap.isTweening(pos)) settle(at);
    }, [at, pos, settle]);
    useEffect(() => () => gsap.killTweensOf(pos), [pos]);
    return { pos, mid, move, settle };
}
type Turning = ReturnType<typeof useTurning>;

/** By hand: dragged, flicked, or turned with the wheel. */
function useHand(drum: React.RefObject<HTMLDivElement | null>, { pos, move, settle }: Turning) {
    const latest = useRef({ move, settle });
    latest.current = { move, settle };
    useEffect(() => {
        const el = drum.current;
        if (!el) return;
        let held: { id: number; y: number; t: number; v: number; far: number } | null = null;
        let rest = 0;
        const down = (e: PointerEvent) => {
            gsap.killTweensOf(pos);
            held = { id: e.pointerId, y: e.clientY, t: e.timeStamp, v: 0, far: 0 };
        };
        const drag = (e: PointerEvent) => {
            if (held?.id !== e.pointerId) return;
            const by = (held.y - e.clientY) / ROW;
            const dt = Math.max(1, e.timeStamp - held.t);
            held = { id: held.id, y: e.clientY, t: e.timeStamp, v: by / dt, far: held.far + Math.abs(by) };
            if (held.far > 0.1) el.setPointerCapture(e.pointerId);
            latest.current.move(pos.p + by);
        };
        const up = (e: PointerEvent) => {
            if (held?.id !== e.pointerId) return;
            const { v, far, t } = held;
            held = null;
            if (far <= 0.1) return; // (pressed, not dragged: the reading under it sees to that)
            const flick = e.timeStamp - t < 70 ? v * 320 : 0;
            latest.current.settle(pos.p + flick, 0.5 + Math.min(1.1, Math.abs(flick) * 0.09));
        };
        const wheel = (e: WheelEvent) => {
            e.preventDefault();
            gsap.killTweensOf(pos);
            latest.current.move(pos.p + clamp(-3, 3, e.deltaY / 70));
            window.clearTimeout(rest);
            rest = window.setTimeout(() => latest.current.settle(pos.p, 0.25), 110);
        };
        const heard = [["pointerdown", down], ["pointermove", drag], ["pointerup", up], ["pointercancel", up]] as [string, EventListener][];
        heard.forEach(([n, f]) => el.addEventListener(n, f));
        el.addEventListener("wheel", wheel, { passive: false });
        return () => {
            heard.forEach(([n, f]) => el.removeEventListener(n, f));
            el.removeEventListener("wheel", wheel);
            window.clearTimeout(rest);
        };
    }, [drum, pos]);
}

/** By key: a step, ten, either end, or whatever's typed. */
function useKeys(readings: string[], at: number, settle: Turning["settle"]) {
    const typed = useRef({ text: "", t: 0 });
    return (e: React.KeyboardEvent) => {
        const to = { ArrowUp: at - 1, ArrowDown: at + 1, PageUp: at - 10, PageDown: at + 10, Home: 0, End: readings.length - 1 }[e.key];
        if (to !== undefined) {
            e.preventDefault();
            return settle(to);
        }
        if (!/^[\p{L}\p{N}]$/u.test(e.key) || e.metaKey || e.ctrlKey) return;
        const going = e.timeStamp - typed.current.t < TYPING_MS ? typed.current.text + e.key : e.key;
        // (what fits nothing any more is the start of something new)
        const text = meantBy(going, readings) < 0 ? e.key : going;
        typed.current = { text, t: e.timeStamp };
        const i = meantBy(text, readings);
        if (i >= 0) settle(i);
    };
}

export function Wheel(props: WheelProps) {
    const { label, readings, at, className = "" } = props;
    const id = useId();
    const drum = useRef<HTMLDivElement>(null);
    const turning = useTurning(props, drum);
    useHand(drum, turning);
    const onKeyDown = useKeys(readings, at, turning.settle);
    const from = Math.max(0, turning.mid - SEEN);
    return (
        <div className={className}>
            <p id={id} className="mb-1 text-center text-[13px] text-neutral-400">
                {label}
            </p>
            <div
                ref={drum}
                role="spinbutton"
                tabIndex={0}
                aria-labelledby={id}
                aria-valuemin={0}
                aria-valuemax={readings.length - 1}
                aria-valuenow={at}
                aria-valuetext={readings[at]}
                onKeyDown={onKeyDown}
                className="group relative cursor-ns-resize touch-none select-none overflow-hidden rounded-lg [mask-image:linear-gradient(transparent,#000_28%,#000_72%,transparent)] [perspective:520px] focus-visible:outline-none"
                style={{ height: ROW * 4.6 }}
            >
                <div aria-hidden className="absolute inset-0 [transform-style:preserve-3d]" style={{ transform: `translateZ(${-ROW * 2.7}px)` }}>
                    {readings.slice(from, turning.mid + SEEN + 1).map((r, k) => (
                        <button key={r} type="button" tabIndex={-1} data-i={from + k} onClick={() => turning.settle(from + k)} className="absolute inset-x-0 top-1/2 cursor-pointer whitespace-nowrap text-center font-display text-xl font-bold text-neutral-300 [backface-visibility:hidden]" style={{ height: ROW, marginTop: -ROW / 2 }}>
                            {r}
                        </button>
                    ))}
                </div>
                <span aria-hidden className="pointer-events-none absolute inset-x-1 top-1/2 rounded-md border-y border-amber-200/45 bg-amber-200/[0.06] group-focus-visible:border group-focus-visible:border-amber-200" style={{ height: ROW + 6, marginTop: -(ROW + 6) / 2 }} />
            </div>
        </div>
    );
}
