"use client";
import { useEffect, useRef, useState } from "react";
import { COUNT, pulls, startBodies, step, type Pull, type Star } from "@/lib/gravity";
import { gsap, isCalm, riseWords, useEntrance, useMotion } from "@/lib/motion";
import { HowTo } from "./how";
import { drawFrame, loadPictures, type System } from "./draw";
import { bringIn, takeHold, type Spot } from "./second";
import { KINDS, joinWindows, trackCorner, type Kind } from "./windows";

// One window of it: a star at its middle, standing where the window is on the screen, and
// a second one to drag onto it. Open another window and that's the second star instead:
// each moves its own bodies, tells the others where they are, and shows all that's over
// its part of the screen.

type Stage = "alone" | "apart" | "near" | "hole";
const APART = "There are two stars here, and each pulls on whatever comes near it. Drag the blue one onto the other.";
const HERE: Record<Stage, string> = {
    alone: APART,
    apart: APART,
    near: "There goes the dust. Keep dragging, until one star is on top of the other.",
    hole: "You made a black hole. Pull it apart again and you get your stars back.",
};
const WINDOWS: Record<Stage, string> = {
    alone: "This window is a star. Any other window with this page in it is another.",
    apart: "Now take hold of the bar at the top of the small window, and drag it slowly toward the star in this one.",
    near: HERE.near,
    hole: "You made a black hole. Pull the windows apart and you get your stars back.",
};

function packed(b: Float32Array) {
    const xy = new Float32Array(COUNT * 2);
    for (let i = 0; i < COUNT; i++) xy.set([b[i * 4], b[i * 4 + 1]], i * 2);
    return xy;
}
/** A star this window looks after, and what goes round it. */
type Own = { star: Star; kind: Kind; bodies: Float32Array | null; xy: Float32Array | null };
function moveOn(own: Own, all: Pull[], dt: number): System {
    const home = all.find((p) => p.ids.includes(own.star.id))!;
    own.bodies ??= startBodies(home);
    for (let i = 0; i < 3; i++) step(own.bodies, all, home, dt / 3);
    const xy = packed(own.bodies);
    const was = own.xy ?? xy;
    own.xy = xy;
    return { kind: own.kind, xy, was };
}

function stageOf(all: Pull[], me: string): Stage {
    const mine = all.find((p) => p.ids.includes(me))!;
    if (mine.hole) return "hole";
    const gap = Math.min(...all.filter((p) => p !== mine).map((p) => Math.hypot(p.x - mine.x, p.y - mine.y)));
    if (gap === Infinity) return "alone";
    return gap < 620 ? "near" : "apart";
}

type Told = { stage: Stage; windows: number };
/** `second`: the star to drag, and where it is in the window; there while there's no other window. */
type Second = { at: Spot; handle: HTMLElement } | null;

function start(cv: HTMLCanvasElement, kind: Kind, second: Second, onStage: (t: Told) => void) {
    const g = cv.getContext("2d")!;
    const trail = document.createElement("canvas").getContext("2d")!;
    const id = Math.random().toString(36).slice(2, 10);
    const [windows, corner, pics] = [joinWindows(id), trackCorner(), loadPictures()];
    const mine: Own = { star: { id, x: 0, y: 0 }, kind, bodies: null, xy: null };
    const guest: Own = { star: { id: "~", x: 0, y: 0 }, kind: "blue", bodies: null, xy: null };
    let at = corner.now();
    let [raf, last, told] = [0, performance.now(), ""];
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const [w, h, k] = [cv.clientWidth, cv.clientHeight, Math.min(window.devicePixelRatio || 1, 2)];
        if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) for (const c of [cv, trail.canvas]) Object.assign(c, { width: Math.round(w * k), height: Math.round(h * k) });
        const o = corner.now();
        const moved: [number, number] = [o.x - at.x, o.y - at.y];
        at = o;
        Object.assign(mine.star, { x: o.x + w / 2, y: o.y + h / 2 });
        const others = windows.others();
        const here = second && !others.length ? second : null;
        if (here) Object.assign(guest.star, { x: o.x + here.at.x, y: o.y + here.at.y });
        if (second) Object.assign(second.handle.style, { transform: `translate(${second.at.x}px,${second.at.y}px)`, display: here ? "" : "none" });
        const owns = here ? [mine, guest] : [mine];
        const all = pulls([...owns.map((s) => s.star), ...others.map((p) => p.star)]);
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const systems: System[] = [...owns.map((s) => moveOn(s, all, dt)), ...others];
        windows.say(mine.star, kind, systems[0].xy);
        const kinds = new Map<string, Kind>([[id, kind], ["~", guest.kind], ...others.map((p) => [p.star.id, p.kind] as const)]);
        drawFrame(g, trail, pics, { w, h, ox: o.x, oy: o.y, moved, t: now / 1000, all, systems, kindOf: (x) => kinds.get(x) ?? "yellow" });
        const stage = stageOf(all, id);
        if (told !== stage + others.length) onStage({ stage, windows: others.length + 1 });
        told = stage + others.length;
    };
    raf = requestAnimationFrame(frame);
    return () => {
        cancelAnimationFrame(raf);
        windows.leave();
        corner.stop();
    };
}

const MOST = 4;
function openAnother(count: number) {
    const [w, h] = [Math.min(620, screen.availWidth * 0.42), Math.min(560, screen.availHeight * 0.6)].map(Math.round);
    const left = Math.round(count % 2 ? screen.availWidth - w - 30 : 30);
    const top = Math.round(count < 3 ? screen.availHeight - h - 40 : 60);
    window.open(`/gravity?star=${KINDS[count % KINDS.length]}`, "_blank", `popup,width=${w},height=${h},left=${left},top=${top}`);
}

/** What's happening, said again word by word whenever that changes. */
function Say({ text }: { text: string }) {
    const box = useRef<HTMLSpanElement>(null);
    useMotion(box, (el) => void riseWords(el, { each: 0.025 }), text);
    return (
        <span key={text} ref={box} className="block">
            {text}
        </span>
    );
}

/** As the two stars become a black hole, light bursts out of it, and the title is drawn in toward it, and springs back. */
function useCollapse(page: React.RefObject<HTMLDivElement | null>, stage: Stage) {
    useEffect(() => {
        const el = page.current;
        if (stage !== "hole" || !el || isCalm()) return;
        const all = gsap.context(() => {
            gsap.fromTo("[data-flash]", { opacity: 0.85, scale: 0.05 }, { opacity: 0, scale: 1.6, duration: 1.4, ease: "power3.out" });
            if (!el.querySelector("h1")) return;
            const { left, top } = el.querySelector("h1")!.getBoundingClientRect();
            const [x, y] = [(window.innerWidth / 2 - left) * 0.16, (window.innerHeight / 2 - top) * 0.2];
            gsap.timeline().to("h1", { x, y, scaleX: 1.12, scaleY: 0.86, skewX: -14, duration: 0.55, ease: "power3.in" }).to("h1", { x: 0, y: 0, scaleX: 1, scaleY: 1, skewX: 0, duration: 1.5, ease: "elastic.out(1,0.42)" });
        }, el);
        return () => all.revert();
    }, [page, stage]);
}

/** The other way to do it, between real windows. */
function BetweenWindows({ windows }: { windows: number }) {
    return (
        <div className="mt-6 max-w-xs border-t border-white/15 pt-4 [text-shadow:0_1px_6px_#000]">
            <p className="text-[15px] leading-snug text-neutral-300">It works between two browser windows as well: open a second one, and drag it over this one.</p>
            {windows === 1 && <HowTo />}
            {windows < MOST && (
                <button type="button" onClick={() => openAnother(windows)} className="mt-3 h-11 rounded-lg border border-white/30 bg-black/50 px-5 text-[15px] text-white transition-colors [text-shadow:none] hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200">
                    {windows === 1 ? "Open another window" : "Open one more"}
                </button>
            )}
            {windows > 1 && <p className="mt-3 hidden text-[13px] leading-snug text-neutral-400 [[data-mac]_&]:block">Does it slip away to the side of the screen? That&apos;s Stage Manager, which shows one window at a time. Drag it back in from the side, or turn that off.</p>}
        </div>
    );
}

/** What the second star is dragged by: a ring round it, and a word, till it has been. */
function SecondStar({ handle, dragged }: { handle: React.RefObject<HTMLButtonElement | null>; dragged: boolean }) {
    return (
        <button
            ref={handle}
            type="button"
            aria-label="The second star. Drag it, or use the arrow keys, to bring it to the first."
            style={{ display: "none" }}
            className="group absolute left-0 top-0 -ml-[70px] -mt-[70px] h-[140px] w-[140px] cursor-grab touch-none select-none rounded-full focus-visible:outline-none active:cursor-grabbing"
        >
            <span data-ring className={`absolute inset-0 rounded-full border border-sky-200/70 transition-opacity duration-500 group-focus-visible:border-2 group-focus-visible:opacity-100 ${dragged ? "opacity-0" : ""}`} />
            <span className={`absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap text-[15px] font-medium text-sky-100 transition-opacity duration-500 [text-shadow:0_1px_6px_#000,0_0_12px_#000] ${dragged ? "opacity-0" : ""}`}>Drag me</span>
        </button>
    );
}

export function Gravity() {
    const canvas = useRef<HTMLCanvasElement>(null);
    const page = useRef<HTMLDivElement>(null);
    const handle = useRef<HTMLButtonElement>(null);
    const [now, setNow] = useState<Told>({ stage: "alone", windows: 1 });
    const [small, setSmall] = useState(false); // one of the windows opened from the first
    const [solo, setSolo] = useState(false); // where there's only ever one window
    const [dragged, setDragged] = useState(false);
    useEffect(() => {
        const [cv, grip] = [canvas.current, handle.current];
        if (!cv || !grip) return;
        const asked = new URLSearchParams(window.location.search).get("star");
        const kind = KINDS.find((k) => k === asked);
        setSmall(!!kind);
        setSolo(window.matchMedia("(hover: none), (pointer: coarse)").matches);
        if (kind) return start(cv, kind, null, setNow);
        const at = bringIn(cv);
        const letGo = takeHold(grip, at, () => setDragged(true));
        const stop = start(cv, "yellow", { at, handle: grip }, setNow);
        return () => {
            stop();
            letGo();
        };
    }, []);
    useEntrance(page, small);
    useCollapse(page, now.stage);
    // (till it has been touched, what to do comes first, however near it is)
    const waiting = now.windows === 1 && !small && !dragged;
    const text = waiting ? APART : (now.windows > 1 || small ? WINDOWS : HERE)[now.stage];
    return (
        <div ref={page} className="fixed inset-0 overflow-hidden bg-black text-white">
            <div aria-hidden className="absolute inset-0 bg-[url(/arcade/sky.jpg)] bg-[length:2600px_auto] bg-[position:30%_45%] opacity-60" />
            <canvas ref={canvas} aria-hidden data-enter className="absolute inset-0 h-full w-full" />
            <div aria-hidden data-flash className="pointer-events-none absolute left-1/2 top-1/2 -ml-[50vmin] -mt-[50vmin] h-[100vmin] w-[100vmin] rounded-full opacity-0" style={{ background: "radial-gradient(closest-side, #fff, rgba(255,214,150,0.6) 22%, rgba(255,140,60,0.18) 55%, transparent)" }} />
            {small ? (
                <p role="status" className="absolute inset-x-0 bottom-4 mx-auto max-w-md px-5 text-center text-[15px] leading-snug text-neutral-100 [text-shadow:0_1px_6px_#000,0_0_14px_#000]">
                    <Say text={text} />
                </p>
            ) : (
                <div className="pointer-events-none absolute left-0 top-0 max-w-md px-5 pt-7 [text-shadow:0_1px_8px_#000] md:px-8 lg:pt-9 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-teal-200">
                        ← Miit Daga
                    </a>
                    <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.1rem,4.4vw,3.6rem)] font-bold leading-[0.98] tracking-tight">Two stars, one gravity</h1>
                    <p role="status" data-enter className="mt-3 min-h-[4.2em] text-base leading-snug text-neutral-200 lg:text-lg">
                        <Say text={text} />
                    </p>
                    <div data-enter>{!solo && <BetweenWindows windows={now.windows} />}</div>
                </div>
            )}
            <SecondStar handle={handle} dragged={dragged} />
        </div>
    );
}
