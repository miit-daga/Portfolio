"use client";
import { useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useCalmLoop } from "./calm-loop";
import { useGaugeProgress, type GaugeAccent } from "./telemetry-gauge";

// A count drawn as an orbit: one satellite per item, so the picture says the
// same thing as the number. They appear one by one as the number counts up,
// then drift round together. `bright` splits the count in two (the first ones
// full strength, the rest dim), for a number with a part worth pointing out.
//
// Same size, ticks and type as TelemetryGauge, which stays for values that are
// a share of something (a score out of 10).

const R = 50;

// Once round every 70 seconds
const ROUND = { frames: { rotate: [0, 360] }, duration: 70, ease: [0, 0, 1, 1] as [number, number, number, number] };

// A point on the orbit, clockwise from 12 o'clock
const at = (turn: number) => {
    const a = (turn - 0.25) * 2 * Math.PI;
    return { x: 60 + R * Math.cos(a), y: 60 + R * Math.sin(a) };
};

export function OrbitGauge({
    count,
    bright = count,
    label,
    caption,
    index,
    accent,
    className,
}: {
    count: number;
    /** How many of the satellites are full strength. All of them by default. */
    bright?: number;
    label: string;
    caption?: string;
    index: number;
    accent: GaugeAccent;
    className?: string;
}) {
    const { ref, progress } = useGaugeProgress(index);
    const orbit = useRef<SVGGElement>(null);
    const reduce = useReducedMotion();
    useCalmLoop(orbit, ROUND, !reduce);
    const rgb = accent.rgb.join(",");
    const shown = Math.round(count * progress);
    // Few satellites are drawn larger, and trail a longer wake
    const size = count > 6 ? 3 : 4.2;
    const wake = Math.min(0.09, 0.42 / count);

    return (
        <div ref={ref} className={cn("group flex flex-col items-center text-center", className)}>
            <div className="relative h-28 w-28 transition-transform duration-300 group-hover:scale-[1.04] md:h-32 md:w-32">
                <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible" aria-hidden>
                    {/* a dark face, so a planet passing behind doesn't read as a satellite */}
                    <circle cx="60" cy="60" r="56" fill="rgba(3,7,16,0.72)" />
                    <circle cx="60" cy="60" r="43" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="3" strokeDasharray="1 8.01" />
                    <circle cx="60" cy="60" r={R} fill="none" stroke={`rgba(${rgb},0.22)`} strokeWidth="1.2" />
                    <g ref={orbit} className="origin-center">
                        {Array.from({ length: count }, (_, i) => {
                            const turn = i / count;
                            const p = at(turn);
                            const from = at(turn - wake);
                            const full = i < bright;
                            return (
                                <g
                                    key={i}
                                    data-satellite={full ? "bright" : "dim"}
                                    className="transition-opacity duration-300 motion-reduce:transition-none"
                                    style={{ opacity: i < shown ? 1 : 0 }}
                                >
                                    <path
                                        d={`M ${from.x} ${from.y} A ${R} ${R} 0 0 1 ${p.x} ${p.y}`}
                                        fill="none"
                                        stroke={accent.hex}
                                        strokeOpacity={full ? 0.55 : 0.2}
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                    />
                                    {full && <circle cx={p.x} cy={p.y} r={size * 2} fill={`rgba(${rgb},0.2)`} />}
                                    <circle cx={p.x} cy={p.y} r={full ? size : size * 0.8} fill={full ? accent.light : "#0b1a2a"} stroke={full ? "none" : `rgba(${rgb},0.7)`} strokeWidth="1.2" />
                                </g>
                            );
                        })}
                    </g>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                    <span
                        className="font-display text-2xl font-bold tabular-nums md:text-3xl"
                        style={{ color: accent.hex, filter: `drop-shadow(0 0 12px rgba(${rgb},0.35))` }}
                    >
                        {shown}
                    </span>
                </div>
            </div>
            {caption && (
                <span className="mt-3 font-mono text-[11px] uppercase tracking-[0.3em] [text-shadow:0_1px_3px_rgba(2,6,23,0.95),0_0_10px_rgba(2,6,23,0.8)]" style={{ color: `rgba(${rgb},0.7)` }}>
                    {caption}
                </span>
            )}
            <span data-sky-avoid className="mt-1 max-w-[10rem] font-mono text-[11px] uppercase leading-relaxed tracking-[0.18em] text-neutral-300 [text-shadow:0_1px_3px_rgba(2,6,23,0.95),0_0_10px_rgba(2,6,23,0.8)]">
                {label}
            </span>
        </div>
    );
}
