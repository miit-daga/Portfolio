"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { IconChecks, IconCloudUp, IconGitPullRequest, IconMessageCode, IconRocket } from "@tabler/icons-react";
import { accentVars, getSection } from "@/constants/sections";

// How a change reaches production in the pipeline I built at work, under the
// work timeline: five steps on one track, each opening what happens there.
// Phones get the steps as a list, everything open. No client named.

const SECTION = getSection("workex");

const STEPS = [
    { title: "Pull request", Icon: IconGitPullRequest, line: "Every change starts as one.", points: ["A larger feature gets a short design note first"] },
    { title: "Checks", Icon: IconChecks, line: "Nothing merges until the machines agree.", points: ["Lint and tests, with 70% coverage on the lines you changed", "Database migrations run up and back down", "Images and secrets scanned with Trivy", "Terraform plan, through a read-only role"] },
    { title: "Review", Icon: IconMessageCode, line: "Then a person reads it.", points: ["I review the team's code"] },
    { title: "Dev", Icon: IconCloudUp, line: "Merging deploys it to the dev environment by itself.", points: ["Cloud Run, on every merge", "No stored keys: Workload Identity Federation"] },
    { title: "Production", Icon: IconRocket, line: "A release goes out in a fixed order.", points: ["Migrations run first", "Then traffic switches to the new version"] },
];

const Points = ({ points }: { points: string[] }) => (
    <ul className="mt-2 space-y-1.5">
        {points.map((p) => (
            <li key={p} className="flex gap-2 text-sm leading-snug text-neutral-300">
                <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: SECTION.hex }} />
                {p}
            </li>
        ))}
    </ul>
);

export function HowIShip() {
    const [on, setOn] = useState(1);
    const reduce = useReducedMotion();
    const step = STEPS[on];
    const rgb = SECTION.rgb.join(",");
    const at = (i: number) => `${10 + i * 20}%`;

    return (
        <section aria-labelledby="how-i-ship" className="relative z-10 mx-auto -mt-10 w-full max-w-5xl px-4 md:px-8" style={accentVars(SECTION)}>
            <div className="rounded-3xl border border-white/10 bg-neutral-950/70 p-5 backdrop-blur-md md:p-8">
                <h3 id="how-i-ship" className="font-display text-xl font-bold text-white md:text-2xl">How I ship</h3>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-400 md:text-base">The pipeline I built at work for a two-service web platform, with GitHub Actions, Terraform and Google Cloud.</p>

                {/* md and up: the track */}
                <div className="mt-8 hidden md:block">
                    <div className="relative">
                        <div aria-hidden className="absolute left-[10%] right-[10%] top-6 h-0.5 rounded-full bg-white/10" />
                        <motion.div aria-hidden className="absolute left-[10%] top-6 h-0.5 origin-left rounded-full" style={{ width: "80%", background: `linear-gradient(90deg, ${SECTION.hex}, ${SECTION.light})` }} initial={false} animate={{ scaleX: on / (STEPS.length - 1) }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 280, damping: 30 }} />
                        <ol className="relative grid grid-cols-5">
                            {STEPS.map(({ title, Icon }, i) => (
                                <li key={title} className="flex justify-center">
                                    <button type="button" aria-pressed={on === i} aria-controls="how-i-ship-step" onClick={() => setOn(i)} className="group flex flex-col items-center gap-2.5 rounded-xl px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300">
                                        <span
                                            className="flex h-12 w-12 items-center justify-center rounded-full border transition-[background-color,border-color,color] duration-300"
                                            style={i <= on ? { background: i === on ? SECTION.hex : "#2a1a0e", borderColor: SECTION.hex, color: i === on ? "#0a0a0a" : SECTION.light } : { background: "#111113", borderColor: "rgba(255,255,255,0.18)", color: "#a3a3a3" }}
                                        >
                                            <Icon className="h-5 w-5" stroke={1.8} aria-hidden />
                                        </span>
                                        <span className={`text-sm font-medium transition-colors ${on === i ? "text-white" : "text-neutral-400 group-hover:text-neutral-200"}`}>{title}</span>
                                    </button>
                                </li>
                            ))}
                        </ol>
                    </div>
                    <div id="how-i-ship-step" aria-live="polite" className="relative mt-6 min-h-[10.5rem] rounded-2xl border p-5" style={{ borderColor: `rgba(${rgb},0.28)`, background: `rgba(${rgb},0.05)` }}>
                        <span aria-hidden className="absolute -top-[7px] h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t bg-[#15100c]" style={{ left: at(on), borderColor: `rgba(${rgb},0.28)` }} />
                        <p className="text-base font-medium text-white">{step.line}</p>
                        <Points points={step.points} />
                    </div>
                </div>

                {/* phones: the same steps, one under the other */}
                <ol className="mt-6 space-y-5 md:hidden">
                    {STEPS.map(({ title, Icon, line, points }, i) => (
                        <li key={title} className="relative flex gap-4">
                            {i < STEPS.length - 1 && <span aria-hidden className="absolute -bottom-5 left-5 top-10 w-0.5 -translate-x-1/2" style={{ background: `rgba(${rgb},0.35)` }} />}
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border" style={{ background: "#2a1a0e", borderColor: SECTION.hex, color: SECTION.light }}>
                                <Icon className="h-5 w-5" stroke={1.8} aria-hidden />
                            </span>
                            <div className="pt-1.5">
                                <p className="font-display text-base font-bold text-white">{title}</p>
                                <p className="mt-0.5 text-sm text-neutral-200">{line}</p>
                                <Points points={points} />
                            </div>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
