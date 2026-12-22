"use client";
import type { ReactNode } from "react";
import { TelemetryGauge, type GaugeAccent } from "./ui/telemetry-gauge";
import { OrbitGauge } from "./ui/orbit-gauge";
import { getSection } from "@/constants/sections";
import { scrollToSection } from "@/lib/scroll-to-section";

type Stat = {
    value: number;
    /** Set for a score: an arc filled to value / max. Counts get an orbit instead. */
    max?: number;
    decimals?: number;
    /** Of a count, how many satellites are full strength (see `detail`). */
    bright?: number;
    label: string;
    /** Shown under the label: on hover or focus, always on touch screens. */
    detail: string;
    to: string;
};

const STATS: Stat[] = [
    { value: 13, bright: 10, label: "Scopus-Indexed Publications", detail: "10 as first author", to: "#publications" },
    { value: 1, label: "Patent Published", detail: "Crop disease detection", to: "#publications" },
    { value: 2, label: "Hackathon Wins", detail: "2nd place, twice", to: "#skills-achievements" },
    { value: 9.22, max: 10, decimals: 2, label: "CGPA", detail: "Out of 10", to: "#education" },
];

// Each reading leads to its section, as the figures in Education do
const StatLink = ({ stat, children }: { stat: Stat; children: ReactNode }) => (
    <a
        href={stat.to}
        aria-label={`${stat.value} ${stat.label}, ${stat.detail}. Go there`}
        onClick={(e) => {
            e.preventDefault();
            scrollToSection(stat.to);
        }}
        className="group/stat flex flex-col items-center rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 focus-visible:ring-offset-8 focus-visible:ring-offset-black"
    >
        {children}
        <span className="mt-1.5 font-mono text-[11px] text-sky-200/90 transition-opacity duration-200 group-hover/stat:opacity-100 group-focus-visible/stat:opacity-100 [@media(hover:hover)]:opacity-0">
            {stat.detail}
        </span>
    </a>
);

export function Stats() {
    const about = getSection("about-me");
    const accent: GaugeAccent = { hex: about.hex, light: about.light, rgb: about.rgb };

    return (
        <div className="grid w-full max-w-3xl grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 md:gap-8">
            {STATS.map((s, i) => {
                const shared = { label: s.label, caption: `tlm·0${i + 1}`, index: i, accent };
                return (
                    <StatLink key={s.label} stat={s}>
                        {s.max ? (
                            <TelemetryGauge value={s.value} max={s.max} decimals={s.decimals} {...shared} />
                        ) : (
                            <OrbitGauge count={s.value} bright={s.bright} {...shared} />
                        )}
                    </StatLink>
                );
            })}
        </div>
    );
}
