"use client";
import { useEffect, useRef, useState } from "react";
import { SERVERS, type Backend, type Part } from "@/lib/backend";
import { gsap, isCalm, useMotion } from "@/lib/motion";
import { TALL, WIDE, drawAll, easeRooms, type Film } from "./draw";
import { throwSparks } from "./sparks";
import { JOBS, NAMES } from "./say";

// The picture of it: each part a button that switches it off, and the requests between them.

const PARTS: Part[] = [...SERVERS, "cache", "db"];
const WIDE_FROM = 620;
const LIVELY = 0.05; // at most this much goes by in a frame, however long it took

export type Seen = { up: Record<Part, boolean>; load: Record<Part, number>; trusted: Record<string, boolean>; breakerOpen: boolean; slow: boolean };

/** Runs the site and draws it, for as long as it's shown. */
function useRunning(b: Backend, visitors: React.RefObject<number>, film: Film) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [tall, setTall] = useState(false);
    useEffect(() => {
        const cv = canvas.current;
        const g = cv?.getContext("2d");
        if (!cv || !g) return;
        let last = gsap.ticker.time;
        // (scrolled out of sight, the site goes on running and nothing is drawn)
        let seen = true;
        const watch = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { rootMargin: "100px" });
        watch.observe(cv);
        const frame = (now: number) => {
            b.step(Math.min(LIVELY, now - last), visitors.current);
            last = now;
            if (!seen) return easeRooms(b, film);
            const [w, h, k] = [cv.clientWidth, cv.clientHeight, Math.min(window.devicePixelRatio || 1, 2)];
            if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) Object.assign(cv, { width: Math.round(w * k), height: Math.round(h * k) });
            const isTall = w < WIDE_FROM;
            setTall(isTall);
            g.setTransform(k, 0, 0, k, 0, 0);
            drawAll({ g, w, h, shape: isTall ? TALL : WIDE, tall: isTall }, b, film);
        };
        gsap.ticker.add(frame);
        return () => {
            watch.disconnect();
            gsap.ticker.remove(frame);
        };
    }, [b, visitors, film]);
    return { canvas, tall };
}

/** What a part does as it goes off, and as it comes on again. */
function usePower(box: React.RefObject<HTMLElement | null>, part: Part, up: boolean, film: Film) {
    const before = useRef(up);
    useEffect(() => {
        if (before.current === up) return;
        before.current = up;
        if (isCalm()) return void (film[part] = up ? 1 : 0);
        gsap.to(film, { [part]: up ? 1 : 0, duration: 0.5 });
        const el = box.current;
        if (!up && el?.parentElement) throwSparks(film.sparks, el.parentElement.offsetLeft, el.parentElement.offsetTop);
        if (up) gsap.fromTo(el, { filter: "brightness(2.4)" }, { filter: "brightness(1)", duration: 0.9, ease: "power2.out", clearProps: "filter" });
        else gsap.timeline().to(el, { x: 5, duration: 0.05, repeat: 5, yoyo: true }).to(el, { x: 0, duration: 0.05 }).fromTo(el, { filter: "brightness(2.6)" }, { filter: "brightness(0.4)", duration: 0.07, repeat: 5, yoyo: true }, 0).set(el, { clearProps: "filter,transform" });
    }, [box, part, up, film]);
}

/** What it's doing, in a word or two. */
function stateOf(part: Part, seen: Seen, paused: boolean) {
    if (!seen.up[part]) return part in seen.trusted && !seen.trusted[part] ? "off, left out" : "off";
    if (paused) return "not being asked";
    return part === "db" && seen.slow ? "very slow" : JOBS[part];
}

function PartButton({ part, at, seen, film, onFlip }: { part: Part; at: [number, number]; seen: Seen; film: Film; onFlip: (p: Part) => void }) {
    const box = useRef<HTMLButtonElement>(null);
    const [up, load] = [seen.up[part], seen.load[part]];
    usePower(box, part, up, film);
    const paused = part === "db" && seen.breakerOpen;
    const slow = part === "db" && seen.slow;
    const state = stateOf(part, seen, paused);
    const bar = load > 0.92 ? "bg-red-400" : load > 0.6 ? "bg-amber-300" : "bg-teal-300";
    return (
        <div data-part className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${at[0]}%`, top: `${at[1]}%` }}>
            <button
                ref={box}
                type="button"
                aria-pressed={!up}
                aria-label={`${NAMES[part]}, ${up ? "on" : "off"}. Switch it ${up ? "off" : "on"}.`}
                onClick={() => onFlip(part)}
                className={`block w-[92px] rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-[138px] sm:px-3.5 sm:py-2.5 ${up && slow ? "border-amber-300 bg-[#1c160a] hover:border-teal-200" : up ? "border-white/25 bg-[#10151b] hover:border-red-300/80" : "border-dashed border-red-400/60 bg-[#160d0f] hover:border-teal-200"}`}
            >
                <span className="flex items-center justify-between gap-2">
                    <span className={`text-[13px] font-semibold sm:text-[15px] ${up ? "text-white" : "text-red-200"}`}>{NAMES[part]}</span>
                    <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${!up ? "bg-red-400" : paused || slow ? "bg-amber-300" : "bg-teal-300"}`} />
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-neutral-400 sm:text-[13px]">{state}</span>
                <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/10">
                    <span className={`block h-full origin-left rounded-full transition-transform duration-200 ${bar}`} style={{ transform: `scaleX(${up ? load : 0})` }} />
                </span>
            </button>
        </div>
    );
}

export function Stage({ b, visitors, seen, onFlip }: { b: Backend; visitors: React.RefObject<number>; seen: Seen; onFlip: (p: Part) => void }) {
    const [film] = useState<Film>(() => ({ wire: 0, sparks: [], rooms: { s1: 0, s2: 0, s3: 0, cache: 0, db: 0 }, s1: 1, s2: 1, s3: 1, cache: 1, db: 1 }));
    const { canvas, tall } = useRunning(b, visitors, film);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => void gsap.to(film, { wire: 1, duration: isCalm() ? 0 : 1.6, delay: isCalm() ? 0 : 0.5, ease: "power1.inOut" }), [film]);
    useMotion(box, () => void gsap.from("[data-part]", { scale: 0, opacity: 0, duration: 0.6, ease: "back.out(1.7)", stagger: 0.12, delay: 0.5, clearProps: "scale,opacity" }));
    const shape = tall ? TALL : WIDE;
    const fixed = "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center";
    return (
        <div ref={box} className="relative h-full w-full">
            <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
            <p className={`${fixed} rounded-md bg-black/80 px-1.5 text-[13px] text-neutral-300 sm:text-[15px]`} style={{ left: `${shape.in[0]}%`, top: `${shape.in[1]}%` }}>
                Visitors
            </p>
            <div data-part className={`${fixed} w-[104px] rounded-xl border border-white/25 bg-[#10151b] px-2 py-2 sm:w-[132px]`} style={{ left: `${shape.lb[0]}%`, top: `${shape.lb[1]}%` }}>
                <p className="text-[13px] font-semibold sm:text-[15px]">Load balancer</p>
                <p className="text-[11px] text-neutral-400 sm:text-[13px]">shares them out</p>
            </div>
            {PARTS.map((p) => (
                <PartButton key={p} part={p} at={shape[p]} seen={seen} film={film} onFlip={onFlip} />
            ))}
        </div>
    );
}
