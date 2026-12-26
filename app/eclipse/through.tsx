"use client";
import { useMemo } from "react";
import { coveredAt, momentOf, sayCovered, whereToLook, type Eclipse } from "@/lib/eclipse-view";
import type { useThrough } from "./use-eclipses";

// How much of the Sun goes, and when: a graph of it, to be dragged through.

const [W, H] = [600, 70];
const clock = (t: number, zone: string) => new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone }).format(t).replace("\u202f", " ");

export function Through({ e, zone, through }: { e: Eclipse; zone: string; through: ReturnType<typeof useThrough> }) {
    const { share, playing, play, drag } = through;
    const now = momentOf(e, share);
    const covered = coveredAt(now);
    const shape = useMemo(() => {
        const top = Math.max(0.12, Math.min(1, e.covered));
        const n = 80;
        return `M0 ${H} ${Array.from({ length: n + 1 }, (_, i) => `L${((i / n) * W).toFixed(1)} ${(H - (coveredAt(momentOf(e, i / n)) / top) * (H - 6)).toFixed(1)}`).join(" ")} L${W} ${H}Z`;
    }, [e]);
    const covers = e.of === "sun" ? "covered" : "in the shadow";
    const seen = now.alt < 0 ? `The ${e.of === "sun" ? "Sun" : "Moon"} is below the horizon.` : `${whereToLook(now)[0].toUpperCase()}${whereToLook(now).slice(1)}.`;
    return (
        <div>
            <p role="status" className="min-h-[3rem] text-[15px] leading-snug tabular-nums text-neutral-100">
                <span className="font-semibold">{clock(now.t, zone)}</span>, {covered < 0.0005 ? `nothing ${covers}` : `${sayCovered(covered)} ${covers}`}. <span className="text-neutral-300">{seen}</span>
            </p>
            <div className="relative mt-2">
                <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-16 w-full overflow-visible">
                    <path d={shape} fill={e.of === "sun" ? "rgba(251,146,60,0.28)" : "rgba(220,90,60,0.3)"} />
                    <clipPath id="gone"><rect width={share * W} height={H} /></clipPath>
                    <path d={shape} fill={e.of === "sun" ? "#fb923c" : "#dc5a3c"} clipPath="url(#gone)" />
                    <line x1={share * W} x2={share * W} y1={0} y2={H} stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                </svg>
                <input type="range" min={0} max={1} step={0.001} value={share} aria-label="Through the eclipse" aria-valuetext={`${clock(now.t, zone)}, ${sayCovered(covered)} ${covers}`} onChange={(ev) => drag(Number(ev.target.value))} className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
            </div>
            <div className="mt-1 flex justify-between text-[13px] tabular-nums text-neutral-400">
                <span>{clock(e.frames[0].t, zone)}</span>
                <span>{clock(e.frames[e.frames.length - 1].t, zone)}</span>
            </div>
            <button type="button" onClick={play} className="mt-3 h-11 rounded-lg bg-amber-200 px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">{playing ? "Stop" : "Play it through"}</button>
        </div>
    );
}
