"use client";
import { useEffect, useRef, useState } from "react";
import { COUNT, pulls, startBodies, step, type Pull, type Star } from "@/lib/gravity";
import { drawFrame, loadPictures, type System } from "./draw";
import { KINDS, joinWindows, trackCorner, type Kind } from "./windows";

// One window of it: a star at its middle, standing where the window is on the screen.
// It moves its own bodies, tells the other windows where they are, and shows all that's
// over its part of the screen. (On a phone, where there's only ever one window, a second
// star passes by on its own.)

type Stage = "alone" | "apart" | "near" | "hole";
const SAY: Record<Stage, string> = {
    alone: "This window is a star, with planets of its own. Open another window and it's a second star, on the same screen, pulling on this one.",
    apart: "Now drag one window toward the other, by its title bar. Go slowly.",
    near: "There goes the dust. Closer still, until the two stars touch.",
    hole: "You made a black hole. Pull the windows apart and you get your stars back.",
};

function packed(b: Float32Array) {
    const xy = new Float32Array(COUNT * 2);
    for (let i = 0; i < COUNT; i++) xy.set([b[i * 4], b[i * 4 + 1]], i * 2);
    return xy;
}
/** The passer-by, where there can be no second window. */
const passer = (o: { x: number; y: number }, w: number, h: number, t: number): Star => ({ id: "~", x: o.x + w / 2 + Math.cos(t * 0.23) * w * 0.62, y: o.y + h * 0.5 + Math.sin(t * 0.23) * h * 0.36 });

function stageOf(all: Pull[], me: string): Stage {
    const mine = all.find((p) => p.ids.includes(me))!;
    if (mine.hole) return "hole";
    const gap = Math.min(...all.filter((p) => p !== mine).map((p) => Math.hypot(p.x - mine.x, p.y - mine.y)));
    if (gap === Infinity) return "alone";
    return gap < 620 ? "near" : "apart";
}

function start(cv: HTMLCanvasElement, kind: Kind, solo: boolean, onStage: (s: Stage, windows: number) => void) {
    const g = cv.getContext("2d")!;
    const trail = document.createElement("canvas").getContext("2d")!;
    const id = Math.random().toString(36).slice(2, 10);
    const [windows, corner, pics] = [joinWindows(id), trackCorner(), loadPictures()];
    let at = corner.now();
    let [raf, last, told] = [0, performance.now(), ""];
    let bodies: Float32Array | null = null;
    let was: Float32Array | null = null;
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const [w, h, k] = [cv.clientWidth, cv.clientHeight, Math.min(window.devicePixelRatio || 1, 2)];
        if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) for (const c of [cv, trail.canvas]) Object.assign(c, { width: Math.round(w * k), height: Math.round(h * k) });
        const o = corner.now();
        const moved: [number, number] = [o.x - at.x, o.y - at.y];
        at = o;
        const me: Star = { id, x: o.x + w / 2, y: o.y + h / 2 };
        const others = windows.others();
        const guest = solo ? [passer(o, w, h, now / 1000)] : [];
        const all = pulls([me, ...others.map((p) => p.star), ...guest]);
        const home = all.find((p) => p.ids.includes(id))!;
        bodies ??= startBodies(home);
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        for (let i = 0; i < 3; i++) step(bodies, all, home, dt / 3);
        const xy = packed(bodies);
        windows.say(me, kind, xy);
        const systems: System[] = [{ kind, xy, was: was ?? xy }, ...others];
        was = xy;
        const kinds = new Map<string, Kind>([[id, kind], ["~", "red"], ...others.map((p) => [p.star.id, p.kind] as const)]);
        drawFrame(g, trail, pics, { w, h, ox: o.x, oy: o.y, moved, t: now / 1000, all, systems, kindOf: (x) => kinds.get(x) ?? "yellow" });
        const stage = stageOf(all, id);
        if (told !== stage + others.length) onStage(stage, others.length + 1);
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

export function Gravity() {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [now, setNow] = useState<{ stage: Stage; windows: number }>({ stage: "alone", windows: 1 });
    const [small, setSmall] = useState(false); // one of the windows opened from the first
    const [solo, setSolo] = useState(false);
    useEffect(() => {
        const asked = new URLSearchParams(window.location.search).get("star") as Kind | null;
        const kind = asked && KINDS.includes(asked) ? asked : "yellow";
        const touch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
        setSmall(!!asked);
        setSolo(touch);
        return start(canvas.current!, kind, touch, (stage, windows) => setNow({ stage, windows }));
    }, []);
    const text = solo ? "Every star pulls on whatever comes near, and here one is passing by. On a computer you can do it yourself: open two windows, and drag them together." : SAY[now.stage];
    return (
        <div className="fixed inset-0 overflow-hidden bg-black text-white">
            <div aria-hidden className="absolute inset-0 bg-[url(/arcade/sky.jpg)] bg-[length:2600px_auto] bg-[position:30%_45%] opacity-60" />
            <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
            {small ? (
                <p role="status" className="absolute inset-x-0 bottom-4 mx-auto max-w-md px-5 text-center text-[15px] leading-snug text-neutral-100 [text-shadow:0_1px_6px_#000,0_0_14px_#000]">
                    {SAY[now.stage]}
                </p>
            ) : (
                <div className="absolute left-0 top-0 max-w-md px-5 pt-7 [text-shadow:0_1px_8px_#000] md:px-8 lg:pt-9">
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-teal-200">
                        ← Miit Daga
                    </a>
                    <h1 className="mt-4 font-display text-[clamp(2.1rem,4.4vw,3.6rem)] font-bold leading-[0.98] tracking-tight">Two windows, one gravity</h1>
                    <p role="status" className="mt-3 min-h-[4.2em] text-base leading-snug text-neutral-200 lg:text-lg">
                        {text}
                    </p>
                    {!solo && now.windows < MOST && (
                        <button type="button" onClick={() => openAnother(now.windows)} className="mt-2 h-11 rounded-lg bg-teal-300 px-5 font-semibold text-neutral-950 transition-colors [text-shadow:none] hover:bg-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            {now.windows === 1 ? "Open another window" : "Open one more"}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
