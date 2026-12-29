"use client";
import { useLayoutEffect, useRef, useState, type FocusEvent } from "react";
import { IconPlayerPlay, IconPointer } from "@tabler/icons-react";
import { UPSTREAM } from "@/constants/upstream";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";
import { Graph } from "./upstream/graph";
import { CLOSE_SET, CLOSE_UPS, PAD, ROOMY, WIDE } from "./upstream/layout";
import { Panel } from "./upstream/panel";
import { Stories } from "./upstream/story";
import { useFilm } from "./upstream/use-film";

// Fixes merged into other people's projects (constants/upstream.ts), as a Git graph: a line
// for each project, and Miit's branches leaving it and joining back in. The panel below shows
// what the picked one changed, before and after.
//
// The first time it comes in sight it's told as a short film (upstream/film.ts): three
// of the merges near by, then all of them, in its own time: scrolling neither hurries it nor holds the page. It's all
// there to begin with, and only wound back if GSAP has come while it's still below the
// screen: so without it, or under reduced motion, nothing is missing.

const HINT = 44; // px: on a phone, the strip over the graph
const UNDER = 28; // px under the last row there

function useFit() {
    const [fit, setFit] = useState(ROOMY);
    useLayoutEffect(() => {
        const wide = window.matchMedia(WIDE);
        const set = () => setFit(wide.matches ? CLOSE_SET : ROOMY);
        set();
        wide.addEventListener("change", set);
        return () => wide.removeEventListener("change", set);
    }, []);
    return fit;
}

function Hint({ onPlay, className }: { onPlay?: () => void; className: string }) {
    return (
        <div className={cn("items-center justify-between gap-4 text-sm font-medium text-white", className)}>
            <p className="flex items-center gap-2"><IconPointer className="h-4 w-4 shrink-0 text-[rgb(var(--accent-rgb))]" aria-hidden />Press a number<span className="sr-only"> to see what it changed</span></p>
            {onPlay && <button type="button" onClick={onPlay} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/25 px-3 transition-colors hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><IconPlayerPlay className="h-4 w-4" aria-hidden />Play it</button>}
        </div>
    );
}

export function MergedUpstream() {
    const [picked, setPicked] = useState(CLOSE_UPS[0].pr);
    const card = useRef<HTMLDivElement>(null);
    const fit = useFit();
    const wide = fit === CLOSE_SET;
    const stage = PAD + new Set(UPSTREAM.map((u) => u.project)).size * fit.ROW + UNDER;
    const film = useFilm(card, fit, () => (wide ? card.current?.offsetHeight ?? stage : HINT + stage), (story) => setPicked(CLOSE_UPS[story].pr));
    const pick = (pr: number) => {
        setPicked(pr);
        trackEvent("upstream_pick", { pr });
    };
    // The keyboard on something under the film: to the end, where the whole graph is in sight
    const onFocus = (e: FocusEvent) => {
        if (film.on && !(e.target as Element).closest("[data-stories]")) film.skip();
    };
    const play = film.on ? undefined : film.start;
    return (
        <section aria-labelledby="merged-upstream" className="px-2 pb-8 pt-4 lg:pb-4">
            <h3 id="merged-upstream" data-sky-avoid className="font-display text-xl font-bold text-white">Merged upstream</h3>
            <div className="mt-1 lg:flex lg:h-5 lg:items-center lg:justify-between lg:gap-6">
                <p data-sky-avoid className="text-sm text-neutral-300">Fixes and features of mine that are now part of other people&apos;s projects. <a href="/bugs" onClick={() => trackEvent("bugs_link", { from: "upstream" })} className="font-medium text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-[rgb(var(--accent-rgb))]">Run into the bugs yourself</a></p>
                {/* (up here on a wide screen, where the height is wanted for the rows) */}
                <Hint onPlay={play} className={cn("hidden shrink-0 lg:flex", film.on && "lg:invisible")} />
            </div>
            <div ref={card} onFocus={onFocus} className="relative mt-5 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 lg:mt-4">
                <div className="border-b border-white/10 lg:hidden" style={{ height: HINT }}><Hint onPlay={play} className={cn("flex h-full px-[4%]", film.on && "invisible")} /></div>
                <div className="relative overflow-clip">
                    <div data-world className="relative pb-7 pt-4 lg:pb-1.5" style={{ transformOrigin: "0 0" }}><Graph fit={fit} picked={picked} onPick={pick} /></div>
                </div>
                <Panel merge={UPSTREAM.find((u) => u.pr === picked) ?? CLOSE_UPS[0]} decode={film.decode} />
                {film.on && (
                    <div className="absolute inset-x-0" style={wide ? { top: 0, bottom: 0 } : { top: HINT, height: stage }}>
                        <Stories playing={film.playing} onPlay={film.toggle} onSkip={film.skip} onJump={film.jump} />
                    </div>
                )}
            </div>
        </section>
    );
}
