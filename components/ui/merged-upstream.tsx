"use client";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { IconArrowUpRight, IconPlus } from "@tabler/icons-react";
import { UPSTREAM, UPSTREAM_PROJECTS, type Merge } from "@/constants/upstream";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useMoves, type Moves } from "./upstream/use-moves";

// What Miit fixed in other people's projects (constants/upstream.ts), each as one sentence:
// what came out before is struck out, for what comes out now. Pressed, a project shows the
// lines that were changed. How they move is in upstream/moves.ts; without it they're just there.

const LINK = "inline-flex min-h-9 items-center gap-1 rounded-sm font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-[rgb(var(--accent-rgb))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]";
// (a slanted stroke, as with a pen: a level one turns 12 into 42)
const STRUCK = { backgroundImage: "linear-gradient(to top right, transparent calc(50% - 1.5px), rgb(251 113 133) calc(50% - 1px), rgb(251 113 133) calc(50% + 1px), transparent calc(50% + 1.5px))" };
const mergesOf = (project: string) => UPSTREAM.filter((u) => u.project === project).reverse();

function Sentence({ merge: { says, before, after } }: { merge: Merge }) {
    return (
        <span data-says className="block font-display text-lg font-medium leading-snug tracking-tight text-neutral-100 sm:text-[1.6rem] sm:leading-[1.25] lg:text-[1.4rem]">
            {says}{" "}
            <del data-wrong className="relative inline-block whitespace-nowrap px-0.5 text-rose-200/70 no-underline"><span className="sr-only">not </span>{before}<span aria-hidden data-stroke className="absolute inset-0" style={STRUCK} /></del>{" "}
            <ins data-right className="inline-block font-bold text-emerald-300 no-underline"><span className="sr-only">but </span>{after}.</ins>
        </span>
    );
}

/** The lines without the indent they all have: the sign, and what comes after it. */
function linesOf(change: string[]) {
    const indent = Math.min(...change.map((l) => l.slice(1).search(/\S/)));
    return change.map((l) => ({ sign: l[0], code: l.slice(1 + indent) }));
}

function Change({ merge }: { merge: Merge }) {
    return (
        <div>
            <p className="font-mono text-xs text-neutral-400 [overflow-wrap:anywhere]">{merge.file}</p>
            <pre className="mt-2 rounded-lg bg-black/60 py-2.5 text-[12px] leading-relaxed sm:text-[13px]"><code className="block">{linesOf(merge.change).map(({ sign, code }) => <span key={sign + code} data-line className={cn("block whitespace-pre-wrap py-px pl-8 pr-3.5 -indent-5 [overflow-wrap:anywhere]", sign === "+" ? "bg-emerald-400/15 text-emerald-100" : "bg-rose-400/15 text-rose-100")}>{sign} {code}</span>)}</code></pre>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-5 text-sm">
                <a href={merge.href} target="_blank" rel="noopener noreferrer" className={LINK}>See #{merge.pr} on GitHub<IconArrowUpRight className="h-4 w-4" aria-hidden /></a>
                <a href={`/bugs#${merge.tryAt}`} onClick={() => trackEvent("bugs_link", { from: "upstream", pr: merge.pr })} className={LINK}>Try it yourself</a>
            </div>
        </div>
    );
}

function Row({ name, about, moves }: { name: string; about: string; moves: RefObject<Moves | null> }) {
    const [open, setOpen] = useState(false);
    const [there, setThere] = useState(false); // (still, while it closes)
    const box = useRef<HTMLDivElement>(null);
    const merges = mergesOf(name);
    const press = () => {
        setOpen(!open);
        if (!open) {
            setThere(true);
            trackEvent("upstream_pick", { project: name });
        } else if (moves.current && box.current) moves.current.fold(box.current, () => setThere(false));
        else setThere(false);
    };
    useLayoutEffect(() => {
        if (open && box.current) moves.current?.unfold(box.current);
    }, [open, moves]);
    return (
        <li className="border-t border-white/10 first:border-t-0">
            <button type="button" aria-expanded={open} onClick={press} className="group grid w-full grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 px-5 py-5 text-left hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white sm:px-8 sm:py-6 lg:grid-cols-[12rem_1fr_auto] lg:gap-x-6">
                <span data-name className="lg:pt-0.5">
                    <span className="block text-[15px] font-semibold text-[rgb(var(--accent-rgb))] sm:text-base">{name}</span>
                    <span className="block text-[13px] leading-snug text-neutral-400">{about}</span>
                </span>
                <span className="col-span-2 space-y-3 max-lg:row-start-2 lg:col-span-1">{merges.map((m) => <Sentence key={m.pr} merge={m} />)}</span>
                <IconPlus className={cn("mt-1 h-5 w-5 text-neutral-400 transition-transform duration-300 group-hover:text-white motion-reduce:transition-none max-lg:col-start-2 max-lg:row-start-1", open && "rotate-45")} aria-hidden />
            </button>
            {there && <div ref={box} className="overflow-hidden"><div className="grid gap-6 px-5 pb-6 sm:px-8 lg:pl-[15.5rem] lg:pr-[4.75rem]">{merges.map((m) => <Change key={m.pr} merge={m} />)}</div></div>}
        </li>
    );
}

export function MergedUpstream() {
    const list = useRef<HTMLUListElement>(null);
    const moves = useMoves(list);
    return (
        <section aria-labelledby="merged-upstream" className="px-2 pb-8 pt-4">
            <h3 id="merged-upstream" data-sky-avoid className="font-display text-xl font-bold text-white">Merged upstream</h3>
            <p data-sky-avoid className="mt-1 text-sm text-neutral-300">My fixes in software many people build on: what came out before, and what does now. <a href="/bugs" onClick={() => trackEvent("bugs_link", { from: "upstream" })} className="font-medium text-white underline decoration-white/40 underline-offset-4 hover:decoration-[rgb(var(--accent-rgb))]">Run into the bugs yourself</a></p>
            <ul ref={list} className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 lg:mt-4">
                {UPSTREAM_PROJECTS.map((p) => <Row key={p.name} {...p} moves={moves} />)}
            </ul>
        </section>
    );
}
