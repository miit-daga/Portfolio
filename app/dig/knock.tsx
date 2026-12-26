"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { KNOCK_S, SHAKE_DIES_KM, knockAt, knockedTo } from "@/lib/dig";
import { gsap, isCalm, useMotion } from "@/lib/motion";
import type { GaugesHand } from "./gauges";

// How anyone knows what's down there: a knock on the ground, listened for on the other
// side. The push of it gets through; the sideways shake of it dies at the core.

const FAST = 60;
const min = (s: number) => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")} s`;
const CORE = 2891;
const HEARD = [
    { at: 0, text: "Two waves set off: one pushes, and one shakes from side to side, at little more than half the speed." },
    { at: knockAt("push", CORE), text: `${min(knockAt("push", CORE))}: the push reaches the core, and goes on through.` },
    { at: knockAt("shake", SHAKE_DIES_KM), text: `${min(knockAt("shake", SHAKE_DIES_KM))}: the shake gets there, and dies. Only a liquid does that to it.` },
    { at: KNOCK_S, text: `${min(KNOCK_S)}: the push comes out on the other side. The shake never does. Earthquakes knock like this, and from them people worked out that there's a core (1906), and that it's liquid (1926).` },
];

export function Knock({ gauges, onKnock }: { gauges: RefObject<GaugesHand | null>; onKnock: () => void }) {
    const [heard, setHeard] = useState(-1);
    const run = useRef<gsap.core.Tween | null>(null);
    const line = useRef<HTMLParagraphElement>(null);
    useMotion(line, (el) => void gsap.from(el, { opacity: 0, y: 10, duration: 0.45, ease: "power2.out" }), heard);
    useEffect(() => () => void run.current?.kill(), []);
    const knock = () => {
        onKnock();
        run.current?.kill();
        const clock = { s: 0 };
        const on = () => {
            gauges.current?.knock(knockedTo("push", clock.s), knockedTo("shake", clock.s));
            setHeard(HEARD.findLastIndex((h) => clock.s >= h.at - 0.01));
        };
        run.current = gsap.to(clock, { s: KNOCK_S, duration: isCalm() ? 0 : KNOCK_S / FAST, ease: "none", onUpdate: on, onComplete: () => {
            on();
            run.current = gsap.delayedCall(6, () => gauges.current?.knock(null, null));
        } });
        on();
    };
    return (
        <div className="mt-4 max-w-md">
            <button type="button" onClick={knock} className="pointer-events-auto rounded-lg border border-white/50 bg-black/50 px-4 py-2.5 text-[15px] font-medium transition-colors hover:border-white">{heard < 0 ? "How does anyone know? Knock on the ground" : "Knock again"}</button>
            <p ref={line} aria-live="polite" className="mt-2.5 min-h-[4.2rem] text-[15px] leading-snug text-amber-50">{heard >= 0 && HEARD[heard].text}</p>
        </div>
    );
}
