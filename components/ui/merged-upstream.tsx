"use client";
import { useRef, useState } from "react";
import { IconArrowBackUp, IconArrowRight, IconArrowUpRight, IconCheck, IconGitMerge } from "@tabler/icons-react";
import { UPSTREAM, UPSTREAM_PROJECTS } from "@/constants/upstream";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";
import { SCENES } from "./upstream/scenes";
import { useActs } from "./upstream/use-acts";

// What Miit fixed in other people's projects (constants/upstream.ts), as the bugs themselves:
// pick a project and its bug happens, then merge his fix and it comes out right. They're
// small versions of what's on /bugs. Without GSAP, or under reduced motion, each is just
// there as it ends.

const LINK = "inline-flex min-h-9 items-center gap-1 rounded-sm font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-[rgb(var(--accent-rgb))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]";
/** The scenes for one project, by where they are among them all. */
const scenesOf = (project: string) => SCENES.flatMap((s, i) => (s.project === project ? [i] : []));

type Pick = { at: number; merged: number[]; onPick: (at: number) => void };
function Projects({ at, merged, onPick }: Pick) {
    return (
        <div role="group" aria-label="Projects" className="grid grid-cols-2 gap-1 border-b border-white/10 p-2 lg:w-64 lg:shrink-0 lg:grid-cols-1 lg:content-start lg:border-b-0 lg:border-r lg:p-3">
            {UPSTREAM_PROJECTS.map(({ name, about }) => {
                const [mine, on] = [scenesOf(name), SCENES[at].project === name];
                return (
                    <button key={name} type="button" aria-pressed={on} onClick={() => onPick(mine[0])} className={cn("flex min-h-11 items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-3 lg:min-h-[3.6rem]", on ? "bg-[rgba(var(--accent-rgb),0.18)] text-white" : "text-neutral-300 hover:bg-white/5 hover:text-white")}>
                        <span className="min-w-0">
                            <span className="block truncate font-display text-[13px] font-bold sm:text-[15px] lg:text-base">{name}</span>
                            <span className="hidden text-xs leading-snug text-neutral-400 lg:block">{about}</span>
                        </span>
                        {mine.every((i) => merged.includes(SCENES[i].pr)) && <IconCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300 sm:h-4 sm:w-4" stroke={3} aria-label="merged" />}
                    </button>
                );
            })}
        </div>
    );
}

/** Where there's been more than one into the same project: which of them. (On a phone it's down with the links, as 1 and 2.) */
function Which({ at, onPick, low = false }: Omit<Pick, "merged"> & { low?: boolean }) {
    const mine = scenesOf(SCENES[at].project);
    if (mine.length < 2) return null;
    return (
        <div role="group" aria-label="Which of my fixes" className={cn("shrink-0 rounded-lg bg-white/10 p-0.5", low ? "flex sm:hidden" : "hidden sm:flex")}>
            {mine.map((i, n) => <button key={i} type="button" aria-pressed={i === at} aria-label={`Fix #${SCENES[i].pr}`} onClick={() => onPick(i)} className={cn("min-h-9 min-w-9 rounded-md px-2 font-mono text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-3", i === at ? "bg-white text-neutral-950" : "text-neutral-200 hover:text-white")}>{low ? n + 1 : `#${SCENES[i].pr}`}</button>)}
        </div>
    );
}

function Foot({ at, onPick }: Omit<Pick, "merged">) {
    const { pr } = SCENES[at];
    const merge = UPSTREAM.find((u) => u.pr === pr);
    if (!merge) return null;
    return (
        <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1 text-sm max-sm:w-full sm:gap-x-5">
            <Which at={at} onPick={onPick} low />
            <a href={merge.href} target="_blank" rel="noopener noreferrer" className={LINK}>#{pr}<IconArrowUpRight className="h-4 w-4" aria-hidden /><span className="sr-only"> on GitHub</span></a>
            <a href={`/bugs#${merge.tryAt}`} onClick={() => trackEvent("bugs_link", { from: "upstream-stage", pr })} className={LINK}><span className="max-sm:hidden">Try the full version</span><span className="sm:hidden">Full version</span></a>
        </div>
    );
}

type Doing = { fixed: boolean; what: string; next?: string; onMerge: () => void; onUndo: () => void; onNext: () => void };
function Buttons({ fixed, what, next, onMerge, onUndo, onNext }: Doing) {
    const main = "inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-[15px] sm:px-5 font-semibold text-neutral-950 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black";
    if (!fixed) return <button type="button" onClick={onMerge} className={cn(main, "bg-[rgb(var(--accent-rgb))]")}><IconGitMerge className="h-5 w-5" aria-hidden />Merge my {what}</button>;
    return (
        <div className="flex flex-wrap gap-2.5">
            {next && <button type="button" onClick={onNext} className={cn(main, "bg-white")}>Next: {next}<IconArrowRight className="h-4 w-4" aria-hidden /></button>}
            <button type="button" onClick={onUndo} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 px-4 text-[15px] font-medium text-white transition-colors hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><IconArrowBackUp className="h-4 w-4" aria-hidden /><span className="sm:hidden">Undo</span><span className="max-sm:hidden">Break it again</span></button>
        </div>
    );
}

export function MergedUpstream() {
    const [at, setAt] = useState(0);
    const [merged, setMerged] = useState<number[]>([]);
    const stage = useRef<HTMLDivElement>(null);
    const { project, pr, says, Show } = SCENES[at];
    const next = SCENES[at + 1];
    const fixed = merged.includes(pr);
    useActs(stage, pr, fixed);
    const pick = (i: number) => {
        setAt(i);
        trackEvent("upstream_pick", { pr: SCENES[i].pr });
    };
    const merge = () => {
        setMerged([...merged, pr]);
        trackEvent("upstream_merge", { pr });
    };
    return (
        <section aria-labelledby="merged-upstream" className="px-2 pb-8 pt-4">
            <h3 id="merged-upstream" data-sky-avoid className="font-display text-xl font-bold text-white">Merged upstream</h3>
            <p data-sky-avoid className="mt-1 text-sm text-neutral-300">Bugs in software many people build on, and my fixes, now part of it. Pick a project, watch it go wrong, then merge my work.</p>
            {/* (a layer of its own, always: what moves in it then leaves the rest of the page alone) */}
            <div className="isolate mt-5 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 [contain:paint] [will-change:transform] lg:mt-4 lg:flex">
                <Projects at={at} merged={merged} onPick={pick} />
                <div ref={stage} className="min-w-0 flex-1">
                    <div key={`${pr}${fixed}`}>
                        <div className="flex min-h-[4.3rem] items-start justify-between gap-3 px-4 pt-4 sm:min-h-[3.6rem] sm:items-center sm:px-6">
                            <p data-says role="status" className={cn("font-display text-xl font-bold leading-tight tracking-tight sm:text-2xl", fixed ? "text-emerald-200" : "text-white")}>{says[fixed ? 1 : 0]}</p>
                            <Which at={at} onPick={pick} />
                        </div>
                        <div className="mx-4 mt-3 h-[22.5rem] overflow-hidden sm:h-[19.5rem] rounded-xl border border-white/10 sm:mx-6"><Show merged={fixed} /></div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
                        <Buttons fixed={fixed} what={project === "typescript-eslint" ? "change" : "fix"} next={next && (next.project === project ? "fix 2" : next.project)} onMerge={merge} onUndo={() => setMerged(merged.filter((m) => m !== pr))} onNext={() => pick(at + 1)} />
                        <Foot at={at} onPick={pick} />
                    </div>
                </div>
            </div>
        </section>
    );
}
