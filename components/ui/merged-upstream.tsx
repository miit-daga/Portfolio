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
const mergesOf = (project: string) => UPSTREAM.filter((u) => u.project === project).reverse();

type Pick = { at: number; merged: string[]; onPick: (at: number) => void };
function Projects({ at, merged, onPick }: Pick) {
    return (
        <div role="group" aria-label="Projects" className="grid grid-cols-2 gap-1 border-b border-white/10 p-2 lg:w-64 lg:shrink-0 lg:grid-cols-1 lg:content-start lg:border-b-0 lg:border-r lg:p-3">
            {SCENES.map(({ project }, i) => (
                <button key={project} type="button" aria-pressed={at === i} onClick={() => onPick(i)} className={cn("flex min-h-11 items-center justify-between gap-1 rounded-lg px-2 py-1.5 sm:px-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:min-h-[3.6rem]", at === i ? "bg-[rgba(var(--accent-rgb),0.18)] text-white" : "text-neutral-300 hover:bg-white/5 hover:text-white")}>
                    <span className="min-w-0">
                        <span className="block truncate font-display text-[13px] font-bold sm:text-[15px] lg:text-base">{project}</span>
                        <span className="hidden text-xs leading-snug text-neutral-400 lg:block">{UPSTREAM_PROJECTS.find((p) => p.name === project)?.about}</span>
                    </span>
                    {merged.includes(project) && <IconCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-emerald-300" stroke={3} aria-label="merged" />}
                </button>
            ))}
        </div>
    );
}

function Foot({ project }: { project: string }) {
    const merges = mergesOf(project);
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:gap-x-5">
            {merges.map((m) => <a key={m.pr} href={m.href} target="_blank" rel="noopener noreferrer" className={LINK}>#{m.pr}<IconArrowUpRight className="h-4 w-4" aria-hidden /><span className="sr-only"> on GitHub</span></a>)}
            <a href={`/bugs#${merges[0].tryAt}`} onClick={() => trackEvent("bugs_link", { from: "upstream-stage", pr: merges[0].pr })} className={LINK}>Try the full version</a>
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
    const [merged, setMerged] = useState<string[]>([]);
    const stage = useRef<HTMLDivElement>(null);
    const { project, says, Show } = SCENES[at];
    const fixed = merged.includes(project);
    useActs(stage, project, fixed);
    const pick = (i: number) => {
        setAt(i);
        trackEvent("upstream_pick", { project: SCENES[i].project });
    };
    const merge = () => {
        setMerged([...merged, project]);
        trackEvent("upstream_merge", { project });
    };
    return (
        <section aria-labelledby="merged-upstream" className="px-2 pb-8 pt-4">
            <h3 id="merged-upstream" data-sky-avoid className="font-display text-xl font-bold text-white">Merged upstream</h3>
            <p data-sky-avoid className="mt-1 text-sm text-neutral-300">Bugs in software many people build on, and my fixes, now part of it. Pick a project, watch it go wrong, then merge my work.</p>
            <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 lg:mt-4 lg:flex">
                <Projects at={at} merged={merged} onPick={pick} />
                <div ref={stage} className="min-w-0 flex-1">
                    <div key={`${project}${fixed}`}>
                        <p data-says role="status" className={cn("min-h-[4.3rem] px-4 pt-4 font-display text-xl font-bold leading-tight tracking-tight sm:min-h-0 sm:px-6 sm:pt-5 sm:text-2xl", fixed ? "text-emerald-200" : "text-white")}>{says[fixed ? 1 : 0]}</p>
                        <div className="mx-4 mt-4 h-[22.5rem] overflow-hidden sm:h-[19.5rem] rounded-xl border border-white/10 sm:mx-6"><Show merged={fixed} /></div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
                        <Buttons fixed={fixed} what={project === "typescript-eslint" ? "change" : "fix"} next={SCENES[at + 1]?.project} onMerge={merge} onUndo={() => setMerged(merged.filter((m) => m !== project))} onNext={() => pick(at + 1)} />
                        <Foot project={project} />
                    </div>
                </div>
            </div>
        </section>
    );
}
