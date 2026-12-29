import { useEffect, useRef } from "react";
import { IconArrowUpRight } from "@tabler/icons-react";
import type { Merge } from "@/constants/upstream";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";

export type Decode = (el: HTMLElement, from: string, to: string) => void;

function Results({ merge, decode }: { merge: Merge; decode?: Decode }) {
    const after = useRef<HTMLSpanElement>(null);
    const shown = useRef(merge.pr);
    useEffect(() => {
        if (shown.current === merge.pr) return;
        shown.current = merge.pr;
        if (after.current) decode?.(after.current, merge.before, merge.after);
    }, [merge, decode]);
    return (
        <dl className="mt-3 grid gap-3 md:grid-cols-2">
            {[
                { label: "Before", text: merge.before, tone: "border-rose-400/35 bg-rose-950/20 text-rose-100", mark: "text-rose-300" },
                { label: "After", text: merge.after, tone: "border-emerald-400/35 bg-emerald-950/20 text-emerald-100", mark: "text-emerald-300" },
            ].map((x) => (
                <div key={x.label} className={cn("rounded-xl border px-4 py-3 md:min-h-[7rem]", x.tone)}>
                    <dt className={cn("text-xs font-semibold", x.mark)}>{x.label}</dt>
                    <dd className="mt-1.5 font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] [word-break:keep-all]">
                        {/* (the code both share, quieter than what comes of it) */}
                        {merge.code?.map((line) => <span key={line} className="block text-neutral-400">{line}</span>)}
                        {/* (a new element for each fix: GSAP writes in it) */}
                        {x.label === "After" ? <span key={merge.pr}><span className="sr-only">{x.text}</span><span ref={after} aria-hidden>{x.text}</span></span> : x.text}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** What the picked one changed. */
export function Panel({ merge, decode }: { merge: Merge; decode?: Decode }) {
    return (
        <div data-panel aria-live="polite" className="border-t border-white/10 px-[4%] py-4">
            <div className="flex min-h-9 items-center justify-between gap-3 lg:-my-2">
                <p className="flex min-w-0 items-center gap-2 text-sm text-neutral-300">
                    <span className="rounded-full bg-[rgb(var(--accent-rgb))] px-2.5 py-1 font-mono text-xs font-medium leading-none text-neutral-950">#{merge.pr}</span>
                    {merge.project}
                </p>
                {merge.tryAt && (
                    <a href={`/bugs#${merge.tryAt}`} onClick={() => trackEvent("bugs_link", { from: "upstream-panel", pr: merge.pr })} className="inline-flex min-h-9 shrink-0 items-center rounded-lg bg-[rgb(var(--accent-rgb))] px-3.5 text-sm font-semibold text-neutral-950 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                        Try it yourself
                    </a>
                )}
            </div>
            <p className="mt-2.5 text-base font-semibold leading-snug text-white">{merge.fix}</p>
            <Results merge={merge} decode={decode} />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
                <p className="text-neutral-400">{merge.note}</p>
                <a href={merge.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 rounded-sm font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-[rgb(var(--accent-rgb))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]">
                    See #{merge.pr} on GitHub
                    <IconArrowUpRight className="h-4 w-4" aria-hidden />
                </a>
            </div>
        </div>
    );
}
