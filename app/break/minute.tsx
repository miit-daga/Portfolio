"use client";
import { useEffect, useRef } from "react";
import type { Backend } from "@/lib/backend";
import { gsap } from "@/lib/motion";

// The last minute as a graph: how many were answered, and by how many an older copy. Every
// break and every recovery leaves its mark on it.

const SECONDS = 60;
const EVERY = 0.25;
const [W, H] = [600, 60];

type Point = { answered: number; old: number };
/** The edge of an area under a line, the newest at the right. */
const under = (all: Point[], of: (p: Point) => number) => {
    const x = (i: number) => (W - ((all.length - 1 - i) / (SECONDS / EVERY)) * W).toFixed(1);
    return `M${x(0)} ${H} ${all.map((p, i) => `L${x(i)} ${(H - of(p) * (H - 3)).toFixed(1)}`).join(" ")} L${W} ${H}Z`;
};

export function Minute({ b }: { b: Backend }) {
    const box = useRef<SVGSVGElement>(null);
    useEffect(() => {
        const all: Point[] = [];
        const look = () => {
            const { answered, old } = b.recent();
            all.push({ answered, old });
            if (all.length > SECONDS / EVERY + 1) all.shift();
            box.current?.querySelector("[data-err]")?.setAttribute("d", under(all, () => 1));
            box.current?.querySelector("[data-all]")?.setAttribute("d", under(all, (p) => p.answered));
            box.current?.querySelector("[data-old]")?.setAttribute("d", under(all, (p) => p.old));
            again.restart(true);
        };
        const again = gsap.delayedCall(EVERY, look);
        return () => void again.kill();
    }, [b]);
    return (
        <figure>
            <svg ref={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="How many visitors were answered, over the last minute" className="block h-14 w-full rounded-md bg-white/[0.05]">
                <path data-err fill="#7f1d1d" />
                <path data-all fill="#0f766e" />
                <path data-old fill="#d9a62e" />
            </svg>
            <figcaption className="mt-1.5 flex flex-wrap gap-x-4 text-[13px] text-neutral-400">
                <span className="mr-auto">The last minute</span>
                {([["#0f766e", "answered"], ["#d9a62e", "an older copy"], ["#7f1d1d", "an error"]] as const).map(([c, name]) => (
                    <span key={name} className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{name}</span>
                ))}
            </figcaption>
        </figure>
    );
}
