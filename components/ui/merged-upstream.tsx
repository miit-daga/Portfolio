"use client";
import { useEffect, useRef, useState } from "react";
import { IconArrowUpRight, IconPointer } from "@tabler/icons-react";
import { UPSTREAM, UPSTREAM_PROJECTS } from "@/constants/upstream";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";

// Fixes merged into other people's projects (constants/upstream.ts), as a Git
// graph: a line for each project, and Miit's branches leaving it and joining back in.
// The page's scroll moves time along it (GSAP's ScrollTrigger): the lines grow, each
// branch leaves and comes back, and its merge lands with its number. Once it has all
// been drawn it stays. The panel below shows what a fix changed, before and after: it
// follows from merge to merge, which also shows that the two belong together, and then
// whichever number is pressed.
//
// It's all there to begin with, and only wound back if GSAP has come while the graph
// is still below the screen: so without it, or under reduced motion, nothing is missing.

const ORDER = [...UPSTREAM].reverse(); // oldest first, as time runs left to right
const LINE = 64; // the project's line, in px from its row's top
const DIP = 36; // how far a branch drops below it
const [LEFT, RIGHT] = [4, 96]; // the ends of the lines, in %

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
    const [docked, setDocked] = useState(ORDER.length); // how many merges are in
    const [drawing, setDrawing] = useState(false);
    const after = useRef<HTMLSpanElement>(null);
    const decode = useRef<((el: HTMLElement, from: string, to: string) => void) | null>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let gone = false;
        let undo: (() => void) | undefined;

        const start = async () => {
            const [{ gsap }, { ScrollTrigger }, { ScrambleTextPlugin }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger"), import("gsap/ScrambleTextPlugin")]);
            // (already on the screen: leave it as it is)
            if (gone || el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
            gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);
            const all = <T extends Element>(q: string) => [...el.querySelectorAll<T & HTMLElement>(q)];
            const lines = all("[data-line]");
            const heads = all("[data-head]");
            const ends = all("[data-end]");
            const dots = all("[data-dot]").map((d) => ({ d, x: Number(d.dataset.dot), in: false }));
            const branches = ORDER.map((_, k) => {
                const svg = el.querySelector<SVGSVGElement>(`[data-branch="${k}"]`)!;
                const path = svg.querySelector("path")!;
                const length = path.getTotalLength();
                return {
                    svg,
                    tip: el.querySelector<HTMLElement>(`[data-tip="${k}"]`)!,
                    ring: el.querySelector<HTMLElement>(`[data-ring="${k}"]`)!,
                    parts: el.querySelectorAll<HTMLElement>(`[data-part="${k}"]`),
                    // where the branch is, for each step across
                    way: Array.from({ length: 81 }, (_, n) => path.getPointAtLength((length * n) / 80)),
                };
            });
            let merged = -1;
            const time = { x: LEFT };
            const paint = () => {
                const { x } = time;
                const part = (x - LEFT) / (RIGHT - LEFT);
                lines.forEach((l) => (l.style.clipPath = `inset(-4px ${((1 - part) * 100).toFixed(2)}% -4px 0)`));
                heads.forEach((h) => {
                    h.style.left = `${x}%`;
                    h.style.opacity = part > 0.005 && part < 0.995 ? "1" : "0";
                });
                ends.forEach((e) => (e.style.opacity = String(Math.max(0, (part - 0.94) / 0.06))));
                for (const o of dots) {
                    const now = x >= o.x;
                    if (now === o.in) continue;
                    o.in = now;
                    gsap.to(o.d, { scale: now ? 1 : 0, duration: 0.35, ease: now ? "back.out(3)" : "power1.in", overwrite: true });
                }
                branches.forEach((b, k) => {
                    const f = Math.min(1, Math.max(0, (x - leaveAt(k)) / (mergeAt(k) - leaveAt(k)))) * 100;
                    b.svg.style.clipPath = f >= 100 ? "none" : `inset(-4px ${(100 - f).toFixed(2)}% -4px 0)`;
                    const i = Math.max(1, b.way.findIndex((w) => w.x >= f));
                    const [p, q] = [b.way[i - 1], b.way[i]];
                    b.tip.style.top = `${LINE + p.y + (q.y - p.y) * Math.min(1, Math.max(0, (f - p.x) / (q.x - p.x || 1)))}px`;
                    b.tip.style.left = `${leaveAt(k) + ((mergeAt(k) - leaveAt(k)) * f) / 100}%`;
                    b.tip.style.opacity = f > 0 && f < 100 ? "1" : "0";
                });
                const n = ORDER.filter((_, k) => x >= mergeAt(k)).length;
                if (n === merged) return;
                branches.forEach((b, k) => {
                    const now = k < n;
                    if (merged >= 0 && now === k < merged) return;
                    if (merged < 0) return void gsap.set(b.parts, { scale: now ? 1 : 0 });
                    gsap.to(b.parts, { scale: now ? 1 : 0, duration: now ? 0.55 : 0.2, ease: now ? "back.out(2.4)" : "power1.in", stagger: now ? 0.07 : 0, overwrite: true });
                    if (now) gsap.fromTo(b.ring, { scale: 0.5, opacity: 0.9 }, { scale: 3.4, opacity: 0, duration: 0.8, ease: "power2.out", overwrite: true });
                });
                merged = n;
                setDocked(n);
                if (!chose.current && n > 0) setPicked(ORDER[n - 1].pr);
            };
            const ctx = gsap.context(() => {
                gsap.set(all("[data-dot]"), { scale: 0 });
                gsap.to(time, {
                    x: RIGHT,
                    ease: "none",
                    onUpdate: paint,
                    scrollTrigger: {
                        trigger: el,
                        start: "top 82%",
                        end: "top 26%",
                        scrub: 0.7,
                        // drawn once, it stays: nothing here undraws under a visitor reading it
                        onLeave: (self) => {
                            self.kill(false, true);
                            gsap.to(time, { x: RIGHT, duration: Math.max(0.2, ((RIGHT - time.x) / 92) * 1.6), ease: "power1.out", overwrite: true, onUpdate: paint, onComplete: () => setDrawing(false) });
                        },
                    },
                });
            }, el);
            decode.current = (box, from, to) => {
                box.textContent = from;
                gsap.to(box, { duration: 0.8, delay: 0.15, ease: "none", scrambleText: { text: to, chars: "\\u0123456789abcdef", speed: 0.5 } });
            };
            setDrawing(true);
            paint();
            // Something above growing or folding moves this: measured again once the page rests
            let height = document.body.scrollHeight;
            let timer = 0;
            const ro = new ResizeObserver(() => {
                if (document.body.scrollHeight === height) return;
                height = document.body.scrollHeight;
                window.clearTimeout(timer);
                timer = window.setTimeout(() => ScrollTrigger.refresh(true), 200);
            });
            ro.observe(document.body);
            undo = () => {
                ro.disconnect();
                window.clearTimeout(timer);
                gsap.killTweensOf(time);
                ctx.revert();
            };
        };

        const io = new IntersectionObserver(
            ([e]) => {
                if (!e.isIntersecting) return;
                io.disconnect();
                start().catch(() => {});
            },
            { rootMargin: "120% 0px" },
        );
        io.observe(el);
        return () => {
            gone = true;
            io.disconnect();
            undo?.();
        };
    }, []);

    // The "after" puts itself right, out of the "before"
    const first = useRef(true);
    useEffect(() => {
        if (first.current) return void (first.current = false);
        const u = UPSTREAM.find((x) => x.pr === picked);
        if (u && after.current) decode.current?.(after.current, u.before, u.after);
    }, [picked]);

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
                            <span aria-hidden data-line className="absolute left-[4%] right-[4%] h-0.5 -translate-y-1/2 bg-gradient-to-r from-white/10 via-white/45 to-white/45" style={{ top: LINE }} />
                            {Array.from({ length: 16 }, (_, i) => 6 + i * 5.55).map((x) => (
                                <span key={x} aria-hidden data-dot={x} className="absolute -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-neutral-400" style={{ left: `${x}%`, top: LINE }} />
                            ))}
                            {/* now, moving along it */}
                            <span aria-hidden data-head className="absolute -ml-1 -mt-1 h-2 w-2 rounded-full bg-white opacity-0 shadow-[0_0_12px_3px_rgba(255,255,255,0.55)]" style={{ top: LINE }} />
                            <span aria-hidden data-end className="absolute right-[4%] h-2 w-2 -translate-y-1/2 rotate-45 border-r-2 border-t-2 border-white/45" style={{ top: LINE }} />
                            {project.next && <span data-end className="absolute right-[4%] hidden font-mono text-[11px] text-neutral-300 sm:block" style={{ top: LINE - 28 }}>next: {project.next}</span>}

                            {ORDER.map((u, i) => {
                                if (u.project !== project.name) return null;
                                const from = leaveAt(i);
                                const to = mergeAt(i);
                                const there = docked > i;
                                const on = picked === u.pr;
                                return (
                                    <div key={u.pr}>
                                        <svg
                                            data-branch={i}
                                            aria-hidden
                                            viewBox={`0 0 100 ${DIP}`}
                                            preserveAspectRatio="none"
                                            className="absolute overflow-visible"
                                            style={{ left: `${from}%`, width: `${to - from}%`, top: LINE, height: DIP }}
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
                                            className={"group absolute rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]"}
                                            style={{ left: `${from}%`, width: `calc(${to - from}% + 14px)`, top: LINE - 14, height: DIP + 52 }}
                                        >
                                            {/* his commit, at the bottom of the branch */}
                                            <span aria-hidden data-part={i} className="absolute -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-full bg-[rgb(var(--accent-rgb))]" style={{ left: "calc((100% - 14px) / 2)", top: DIP + 14 }} />
                                            {/* and the merge, landing */}
                                            <span aria-hidden data-ring={i} className="pointer-events-none absolute -ml-2 -mt-2 h-4 w-4 rounded-full border-2 border-[rgb(var(--accent-rgb))] opacity-0" style={{ left: "calc(100% - 14px)", top: 14 }} />
                                            <span data-part={i} aria-hidden className="absolute" style={{ left: "calc(100% - 14px)", top: 14 }}>
                                            <span
                                                className={cn("absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[rgb(var(--accent-rgb))] transition-[width,height,background-color,box-shadow] duration-200", on ? "h-5 w-5 bg-[rgb(var(--accent-rgb))] shadow-[0_0_14px_rgba(var(--accent-rgb),0.7)]" : "h-4 w-4 bg-neutral-950 group-hover:bg-[rgba(var(--accent-rgb),0.45)]")}
                                            />
                                            </span>
                                            <span data-part={i} className="absolute" style={{ left: "calc((100% - 14px) / 2)", top: DIP + 25 }}>
                                            <span
                                                className={cn("absolute -translate-x-1/2 rounded-full border px-2.5 py-1 font-mono text-xs font-medium leading-none transition-colors", on ? "border-[rgb(var(--accent-rgb))] bg-[rgb(var(--accent-rgb))] text-neutral-950" : "border-[rgba(var(--accent-rgb),0.6)] bg-[rgba(var(--accent-rgb),0.12)] text-white group-hover:bg-[rgba(var(--accent-rgb),0.35)]")}
                                            >
                                                #{u.pr}
                                            </span>
                                            </span>
                                        </button>
                                        <span aria-hidden data-tip={i} className="pointer-events-none absolute -ml-1 -mt-1 h-2 w-2 rounded-full bg-[rgb(var(--accent-rgb))] opacity-0 shadow-[0_0_12px_3px_rgba(var(--accent-rgb),0.7)]" />
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>

                {/* what the picked one changed */}
                <div aria-live={drawing ? "off" : "polite"} className="border-t border-white/10 px-[4%] py-5">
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
                                <dd className="mt-1.5 font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] [word-break:keep-all]">
                                    {x.label === "After" ? (
                                        // (a new element for each fix: GSAP writes in it)
                                        <span key={chosen.pr}>
                                            <span className="sr-only">{x.text}</span>
                                            <span ref={after} aria-hidden>{x.text}</span>
                                        </span>
                                    ) : (
                                        x.text
                                    )}
                                </dd>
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
