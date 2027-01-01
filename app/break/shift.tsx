"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { answeredSince, tally, type Backend, type Part } from "@/lib/backend";
import { gsap, riseWords, useMotion } from "@/lib/motion";
import { CROWD, ON_CALL, RUSH, SHIFT_S, mend, planShift, sayDown, strike, verdict } from "@/lib/on-call";

// A minute on call: what goes wrong, when, and how whoever took it did.

const BEST = "break-best";
const COUNT_IN_S = 3;
type Now = { left: number; answered: number; fixed: number };
type Shift = ReturnType<typeof useShift>;

const readBest = () => {
    try {
        return Number(localStorage.getItem(BEST)) || 0;
    } catch {
        return 0;
    }
};
function keepBest(v: number) {
    try {
        localStorage.setItem(BEST, String(v));
    } catch {
        // (not remembered, then)
    }
}

export function useShift(b: Backend, visitors: RefObject<number>, putRight: () => void, look: () => void) {
    const [state, setState] = useState<"off" | "on" | "over">("off");
    const [now, setNow] = useState<Now>({ left: SHIFT_S, answered: 1, fixed: 0 });
    const [best, setBest] = useState(0);
    const fixed = useRef(0);
    const tidy = useRef({ putRight, look });
    tidy.current = { putRight, look };
    useEffect(() => setBest(readBest()), []);
    useEffect(() => {
        if (state !== "on") return;
        fixed.current = 0;
        tidy.current.putRight();
        Object.assign(b.safety, ON_CALL);
        visitors.current = RUSH;
        const plan = planShift();
        let from = tally(b);
        let crowdTill = 0;
        const clock = { s: -COUNT_IN_S };
        const on = () => {
            for (; plan.length && plan[0].at <= clock.s; plan.shift()) {
                strike(b, plan[0].what);
                if (plan[0].what === "crowd") crowdTill = clock.s + CROWD.for;
                tidy.current.look();
            }
            visitors.current = RUSH + (clock.s < crowdTill ? CROWD.more : 0);
            if (clock.s < 0) from = tally(b);
            setNow({ left: Math.ceil(Math.min(SHIFT_S, SHIFT_S - clock.s)), answered: answeredSince(b, from), fixed: fixed.current });
        };
        const over = () => {
            const answered = answeredSince(b, from);
            if (answered > readBest()) keepBest(answered);
            setBest(readBest());
            setState("over");
            tidy.current.putRight();
        };
        const run = gsap.to(clock, { s: SHIFT_S, duration: SHIFT_S + COUNT_IN_S, ease: "none", onUpdate: on, onComplete: over });
        return () => void run.kill();
    }, [state, b, visitors]);
    const press = useCallback((p: Part) => {
        if (mend(b, p)) fixed.current++;
    }, [b]);
    const stop = () => {
        setState("off");
        tidy.current.putRight();
    };
    return { state, now, best, press, start: () => setState("on"), stop };
}

const percent = (v: number) => `${(v * 100).toFixed(1)}%`;

/** How it's going, large, while it goes; and how it went. */
export function ShiftPanel({ shift, button }: { shift: Shift; button: string }) {
    const { state, now, best } = shift;
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, () => {
        if (state === "over") riseWords("[data-verdict]", { each: 0.03 });
    }, state);
    const tone = now.answered > 0.94 ? "text-teal-200" : now.answered > 0.87 ? "text-amber-200" : "text-red-300";
    return (
        <div ref={box} className="rounded-xl border border-amber-200/40 bg-[#14110a] p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
                <p className={`font-display text-5xl font-bold leading-none tabular-nums ${tone}`}>{percent(now.answered)}</p>
                <p className="text-[15px] leading-snug text-neutral-300">{state === "on" ? `of visitors answered. ${now.left} s to go.` : `of visitors answered. You put ${now.fixed} ${now.fixed === 1 ? "thing" : "things"} right.`}</p>
            </div>
            {state === "on" ? (
                <>
                    <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full origin-left bg-amber-200" style={{ transform: `scaleX(${now.left / SHIFT_S})` }} /></div>
                    <p className="mt-3 text-[15px] text-neutral-200">Things will break without warning. Press whatever goes red, or says it&apos;s slow, as fast as you can.</p>
                    <button type="button" onClick={shift.stop} className={`${button} mt-3`}>Give up</button>
                </>
            ) : null}
            {/* (only how it ended is read out: the counting would talk over everything) */}
            <div role="status">
                {state !== "on" && (
                    <>
                        <p data-verdict className="mt-3 max-w-2xl text-base leading-snug text-white">{verdict(now.answered)}</p>
                        <p className="mt-1.5 text-[15px] text-neutral-300">Kept up all year, that would leave the site down for {sayDown(now.answered)}. Your best so far is {percent(best)}.</p>
                    </>
                )}
            </div>
            {state !== "on" && (
                <>
                    <div className="mt-3 flex gap-2.5">
                        <button type="button" onClick={shift.start} className="h-11 rounded-lg bg-amber-200 px-4 text-[15px] font-semibold text-black hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Another minute</button>
                        <button type="button" onClick={shift.stop} className={button}>That&apos;s enough</button>
                    </div>
                </>
            )}
        </div>
    );
}
