"use client";
import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { IconArrowUpRight, IconPointer } from "@tabler/icons-react";
import { UPSTREAM, UPSTREAM_PROJECTS } from "@/constants/upstream";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";
import { RocketIcon } from "./rocket";

// Fixes merged into other people's projects (constants/upstream.ts), as a Git
// graph: a line for each project, and Miit's branches leaving it and joining back
// in. The first time it's seen, a small rocket flies each branch in turn and docks
// at the merge; after that nothing here moves. The panel below shows what a fix
// changed, before and after: it follows the rocket from merge to merge, which also
// shows that the two belong together, and then whichever number is pressed.

const ORDER = [...UPSTREAM].reverse(); // oldest first, as time runs left to right
const LINE = 64; // the project's line, in px from its row's top
const DIP = 36; // how far a branch drops below it
const FLY_MS = 1100;
const REST_MS = 500; // at each merge, with its fix in the panel

// Across the graph, in %: each merge has a slot, in the order they were merged
const START = 4;
const SLOT = (92 - START) / ORDER.length;
const mergeAt = (i: number) => START + SLOT * (i + 1) - SLOT * 0.12;
const leaveAt = (i: number) => START + SLOT * i + SLOT * 0.18;

// A branch, in a box 100 wide, stretched to its slot
const BRANCH = `M0,0 C20,0 14,${DIP} 34,${DIP} L66,${DIP} C86,${DIP} 80,0 100,0`;

export function MergedUpstream() {
    const [picked, setPicked] = useState(UPSTREAM[0].pr);
    const chose = useRef(false); // the visitor has pressed one: the panel is theirs
    const ref = useRef<HTMLDivElement>(null);
    const seen = useInView(ref, { once: true, amount: 0.5 });
    const reduce = useReducedMotion();
    // how many merges have docked, and how far along the next one is
    const [docked, setDocked] = useState(0);
    const [landed, setLanded] = useState(-1); // the one the rocket is resting at
    const flying = seen && !reduce && docked < ORDER.length;
    const branch = useRef<SVGSVGElement>(null);
    const ship = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        if (seen && reduce) setDocked(ORDER.length);
    }, [seen, reduce]);
    useEffect(() => {
        if (!flying) return;
        const path = branch.current?.querySelector("path");
        if (!path) return;
        const length = path.getTotalLength();
        const from = leaveAt(docked);
        const span = mergeAt(docked) - from;
        let raf = 0;
        let rest = 0;
        const start = performance.now();
        const step = (now: number) => {
            const t = Math.min(1, Math.max(0, now - start) / FLY_MS);
            const p = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
            const at = path.getPointAtLength(length * p);
            const ahead = path.getPointAtLength(Math.min(length, length * p + 2));
            if (branch.current) branch.current.style.clipPath = `inset(-4px ${100 - at.x}% -4px 0)`;
            if (ship.current && ref.current) {
                const wide = (ref.current.clientWidth * span) / 10000; // px for each unit across
                const turn = p < 1 ? Math.atan2(ahead.y - at.y, (ahead.x - at.x) * wide) : 0;
                ship.current.style.left = `${from + (span * at.x) / 100}%`;
                ship.current.style.top = `${LINE + at.y}px`;
                ship.current.style.transform = `translate(-50%, -50%) rotate(${turn + Math.PI / 2}rad)`;
                ship.current.style.opacity = "1";
            }
            if (t < 1) raf = requestAnimationFrame(step);
            else {
                setLanded(docked);
                if (!chose.current) setPicked(ORDER[docked].pr);
                rest = window.setTimeout(() => setDocked((n) => n + 1), docked < ORDER.length - 1 ? REST_MS : 0);
            }
        };
        raf = requestAnimationFrame(step);
        return () => {
            cancelAnimationFrame(raf);
            window.clearTimeout(rest);
        };
    }, [flying, docked]);

    const chosen = UPSTREAM.find((u) => u.pr === picked) ?? UPSTREAM[0];

    return (
        <section aria-labelledby="merged-upstream" className="px-2 pb-8 pt-4">
            <h3 id="merged-upstream" data-sky-avoid className="font-display text-xl font-bold text-white">Merged upstream</h3>
            <p data-sky-avoid className="mt-1 text-sm text-neutral-300">Fixes of mine that are now part of other people&apos;s projects.</p>

            <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950/90">
                <p className="flex items-center gap-2 border-b border-white/10 px-[4%] py-3 text-sm font-medium text-white">
                    <IconPointer className="h-4 w-4 shrink-0 text-[rgb(var(--accent-rgb))]" aria-hidden />
                    Press a number to see what that fix changed
                </p>
                <div ref={ref} className="relative px-0 pt-5">
                    {UPSTREAM_PROJECTS.map((project) => (
                        <div key={project.name} className="relative h-36">
                            <p className="absolute left-[4%] right-[4%] top-0 flex flex-wrap items-baseline gap-x-3">
                                <span className="font-display text-lg font-bold text-white">{project.name}</span>
                                <span className="text-xs text-neutral-400 sm:text-sm">{project.about}</span>
                            </p>

                            {/* the project's own line, with other people's commits on it */}
                            <span aria-hidden className="absolute left-[4%] right-[4%] h-0.5 -translate-y-1/2 bg-gradient-to-r from-white/10 via-white/45 to-white/45" style={{ top: LINE }} />
                            {Array.from({ length: 16 }, (_, i) => 6 + i * 5.55).map((x) => (
                                <span key={x} aria-hidden className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-400" style={{ left: `${x}%`, top: LINE }} />
                            ))}
                            <span aria-hidden className="absolute right-[4%] h-2 w-2 -translate-y-1/2 rotate-45 border-r-2 border-t-2 border-white/45" style={{ top: LINE }} />
                            {project.next && <span className="absolute right-[4%] hidden font-mono text-[11px] text-neutral-300 sm:block" style={{ top: LINE - 28 }}>next: {project.next}</span>}

                            {ORDER.map((u, i) => {
                                if (u.project !== project.name) return null;
                                const from = leaveAt(i);
                                const to = mergeAt(i);
                                const done = docked > i;
                                const there = done || landed === i;
                                const now = flying && docked === i;
                                const on = picked === u.pr;
                                return (
                                    <div key={u.pr}>
                                        <svg
                                            ref={now ? branch : undefined}
                                            aria-hidden
                                            viewBox={`0 0 100 ${DIP}`}
                                            preserveAspectRatio="none"
                                            className="absolute overflow-visible"
                                            style={{ left: `${from}%`, width: `${to - from}%`, top: LINE, height: DIP, clipPath: done ? undefined : "inset(-4px 100% -4px 0)" }}
                                        >
                                            <path d={BRANCH} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={on ? 3 : 2} className="transition-[stroke] duration-200" stroke={on ? "rgb(var(--accent-rgb))" : "rgba(var(--accent-rgb),0.55)"} />
                                        </svg>
                                        <button
                                            type="button"
                                            aria-pressed={on}
                                            disabled={!there}
                                            aria-label={`${u.project} pull request ${u.pr}, merged ${u.on}`}
                                            onClick={() => {
                                                chose.current = true;
                                                setPicked(u.pr);
                                                trackEvent("upstream_pick", { pr: u.pr });
                                            }}
                                            className={cn("group absolute rounded-xl transition-opacity duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]", there ? "opacity-100" : "opacity-0")}
                                            style={{ left: `${from}%`, width: `calc(${to - from}% + 14px)`, top: LINE - 14, height: DIP + 52 }}
                                        >
                                            {/* his commit, at the bottom of the branch */}
                                            <span aria-hidden className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[rgb(var(--accent-rgb))]" style={{ left: "calc((100% - 14px) / 2)", top: DIP + 14 }} />
                                            {/* and the merge */}
                                            <span
                                                aria-hidden
                                                className={cn("absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[rgb(var(--accent-rgb))] transition-all duration-200", on ? "h-5 w-5 bg-[rgb(var(--accent-rgb))] shadow-[0_0_14px_rgba(var(--accent-rgb),0.7)]" : "h-4 w-4 bg-neutral-950 group-hover:bg-[rgba(var(--accent-rgb),0.45)]")}
                                                style={{ left: "calc(100% - 14px)", top: 14 }}
                                            />
                                            <span
                                                className={cn("absolute -translate-x-1/2 rounded-full border px-2.5 py-1 font-mono text-xs font-medium leading-none transition-colors", on ? "border-[rgb(var(--accent-rgb))] bg-[rgb(var(--accent-rgb))] text-neutral-950" : "border-[rgba(var(--accent-rgb),0.6)] bg-[rgba(var(--accent-rgb),0.12)] text-white group-hover:bg-[rgba(var(--accent-rgb),0.35)]")}
                                                style={{ left: "calc((100% - 14px) / 2)", top: DIP + 25 }}
                                            >
                                                #{u.pr}
                                            </span>
                                        </button>
                                        {now && (
                                            <span ref={ship} aria-hidden className="pointer-events-none absolute z-10 opacity-0">
                                                <RocketIcon isIgnited style={{ width: 30, height: 30 }} />
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>

                {/* what the picked one changed */}
                <div aria-live={flying ? "off" : "polite"} className="border-t border-white/10 px-[4%] py-5">
                    <p className="flex items-center gap-2 text-sm text-neutral-300">
                        <span className="rounded-full bg-[rgb(var(--accent-rgb))] px-2.5 py-1 font-mono text-xs font-medium leading-none text-neutral-950">#{chosen.pr}</span>
                        {chosen.project}
                    </p>
                    <p className="mt-2.5 text-base font-semibold leading-snug text-white">{chosen.fix}</p>
                    <dl className="mt-4 grid gap-3 md:grid-cols-2">
                        {[
                            { label: "Before", text: chosen.before, tone: "border-rose-400/35 bg-rose-950/20 text-rose-100", mark: "text-rose-300" },
                            { label: "After", text: chosen.after, tone: "border-emerald-400/35 bg-emerald-950/20 text-emerald-100", mark: "text-emerald-300" },
                        ].map((x) => (
                            <div key={x.label} className={cn("rounded-xl border px-4 py-3 md:min-h-[5.75rem]", x.tone)}>
                                <dt className={cn("text-xs font-semibold", x.mark)}>{x.label}</dt>
                                <dd className="mt-1.5 font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] [word-break:keep-all]">{x.text}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
                        <p className="text-neutral-400">{chosen.note}</p>
                        <a href={chosen.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 rounded-sm font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-[rgb(var(--accent-rgb))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]">
                            Merged {chosen.on}, #{chosen.pr}
                            <IconArrowUpRight className="h-4 w-4" aria-hidden />
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}
