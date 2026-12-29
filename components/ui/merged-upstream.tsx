"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconArrowUpRight, IconPointer } from "@tabler/icons-react";
import { UPSTREAM, UPSTREAM_PROJECTS } from "@/constants/upstream";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";

// Fixes merged into other people's projects (constants/upstream.ts), as a Git
// graph: a line for each project, and Miit's branches leaving it and joining back in.
// The page's scroll moves time along it (GSAP's ScrollTrigger): the lines grow, each
// branch leaves and comes back, its merge lands with its number, and from there on the
// project's own line carries his colour. On a computer the page holds still for it, a
// little under two screens of scroll, and the camera goes in close, follows, and pulls back at
// the end; elsewhere it's drawn in passing, and once drawn it stays. The panel below shows what a fix changed, before and after: it
// follows from merge to merge, which also shows that the two belong together, and then
// whichever number is pressed.
//
// It's all there to begin with, and only wound back if GSAP has come while the graph
// is still below the screen: so without it, or under reduced motion, nothing is missing.

// By the day they were merged, oldest first, whichever line they're on: time runs left to
// right along all of them
const ORDER = [...UPSTREAM].reverse();
// The project's line, in px from its row's top; how far a branch drops below it; and a
// row's height. On a wide screen, where a name and what it is share a line, it's closer
// set, so that five rows and the panel still fit a laptop's, and the page can hold for it
type Fit = { LINE: number; DIP: number; ROW: number };
const [ROOMY, CLOSE_SET]: Fit[] = [{ LINE: 54, DIP: 28, ROW: 120 }, { LINE: 38, DIP: 20, ROW: 90 }];
const WIDE = "(min-width: 1024px)";
const [LEFT, RIGHT] = [4, 96]; // the ends of the lines, in %
const PAD = 16; // px above the first project's row
const CLOSE = 2.2; // how near the camera goes (one row at a time: the others fade out)
const SPARKS = 16;
const rowOf = (i: number) => UPSTREAM_PROJECTS.findIndex((p) => p.name === ORDER[i].project);

// Across the graph, in %: each merge has a slot, in that order
const START = 4;
const SLOT = (92 - START) / ORDER.length;
const mergeAt = (i: number) => START + SLOT * (i + 1) - SLOT * 0.12;
const leaveAt = (i: number) => START + SLOT * i + SLOT * 0.18;

// A branch, in a box 100 wide, stretched to its slot
const branch = (dip: number) => `M0,0 C20,0 14,${dip} 34,${dip} L66,${dip} C86,${dip} 80,0 100,0`;

const PressHint = ({ className }: { className: string }) => (
    <p className={cn("items-center gap-2 text-sm font-medium text-white", className)}>
        <IconPointer className="h-4 w-4 shrink-0 text-[rgb(var(--accent-rgb))]" aria-hidden />
        Press a number to see what it changed
    </p>
);

export function MergedUpstream() {
    const [picked, setPicked] = useState(UPSTREAM[0].pr);
    const chose = useRef(false); // the visitor has pressed one: the panel is theirs
    const root = useRef<HTMLElement>(null);
    const ref = useRef<HTMLDivElement>(null);
    const world = useRef<HTMLDivElement>(null);
    const [docked, setDocked] = useState(ORDER.length); // how many merges are in
    const [drawing, setDrawing] = useState(false);
    const after = useRef<HTMLSpanElement>(null);
    const [fit, setFit] = useState(ROOMY);
    const { LINE, DIP, ROW } = fit;
    const now = useRef(fit); // (for what's drawn by the scroll)
    now.current = fit;
    useLayoutEffect(() => {
        const wide = window.matchMedia(WIDE);
        const set = () => setFit(wide.matches ? CLOSE_SET : ROOMY);
        set();
        wide.addEventListener("change", set);
        return () => wide.removeEventListener("change", set);
    }, []);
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
            const names = all("[data-name]");
            const rows = all("[data-row]");
            const mine = all("[data-mine]").map((m) => ({ m, from: Number(m.dataset.mine) }));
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
                    sparks: [...el.querySelectorAll<HTMLElement>(`[data-spark="${k}"]`)],
                    parts: el.querySelectorAll<HTMLElement>(`[data-part="${k}"]`),
                    // where the branch is, for each step across
                    way: Array.from({ length: 81 }, (_, n) => path.getPointAtLength((length * n) / 80)),
                };
            });
            let merged = -1;
            const time = { x: LEFT };
            // The camera: how far it has gone in, and come out again (apart: they're moved by
            // different stretches of the scroll), and the little push it gets as a merge lands
            const cam = { in: 0, out: 0, hit: 0 };
            const near = () => 1 + (CLOSE - 1) * cam.in * (1 - cam.out);
            const look = () => {
                const [w, h] = [el.clientWidth, el.clientHeight];
                const z = near() + (near() - 1) * cam.hit;
                // (over the row where the next thing happens, moving across between two)
                let row = rowOf(0);
                for (let k = 1; k < ORDER.length; k++) {
                    const t = Math.min(1, Math.max(0, (time.x - mergeAt(k - 1) - 1) / (leaveAt(k) - mergeAt(k - 1) - 1)));
                    row += (rowOf(k) - rowOf(k - 1)) * t * t * (3 - 2 * t);
                }
                const tx = Math.min(0, Math.max(w - w * z, w * 0.55 - (time.x / 100) * w * z));
                const ty = Math.min(0, Math.max(h - h * z, h / 2 - (PAD + (row + 0.5) * now.current.ROW) * z));
                world.current!.style.transform = z > 1.0005 ? `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${z.toFixed(4)})` : "none";
                const close = (near() - 1) / (CLOSE - 1);
                rows.forEach((q, i) => (q.style.opacity = String(1 - 0.96 * close * Math.min(1, Math.abs(row - i)))));
                // (each project's name stays in sight as its line goes by)
                names.forEach((q) => (q.style.transform = z > 1.0005 ? `translateX(${(-tx / z).toFixed(2)}px)` : "none"));
            };
            const paint = () => {
                const { x } = time;
                look();
                const part = (x - LEFT) / (RIGHT - LEFT);
                lines.forEach((l) => (l.style.clipPath = `inset(-4px ${((1 - part) * 100).toFixed(2)}% -4px 0)`));
                mine.forEach(({ m, from }) => (m.style.clipPath = `inset(-6px ${(x <= from ? 100 : (1 - (x - from) / (RIGHT - from)) * 100).toFixed(2)}% -6px 0)`));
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
                    b.tip.style.top = `${now.current.LINE + p.y + (q.y - p.y) * Math.min(1, Math.max(0, (f - p.x) / (q.x - p.x || 1)))}px`;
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
                    if (!now) return;
                    gsap.fromTo(b.ring, { scale: 0.5, opacity: 1 }, { scale: 5, opacity: 0, duration: 0.9, ease: "power2.out", overwrite: true });
                    b.sparks.forEach((q, n) => {
                        const turn = (n / SPARKS) * Math.PI * 2 + 0.2;
                        const far = n % 2 ? 58 : 34;
                        gsap.fromTo(q, { x: 0, y: 0, scale: 1, opacity: 1 }, { x: Math.cos(turn) * far, y: Math.sin(turn) * far, scale: 0.2, opacity: 0, duration: n % 2 ? 0.95 : 0.7, ease: "power3.out", overwrite: true });
                    });
                    gsap.fromTo(cam, { hit: 0.22 }, { hit: 0, duration: 0.7, ease: "power2.out", overwrite: false, onUpdate: look });
                });
                merged = n;
                setDocked(n);
                // (before the first has landed, the one on its way)
                if (!chose.current) setPicked(ORDER[Math.max(0, n - 1)].pr);
            };
            const whole = root.current!;
            // The page holds still for it where there's a mouse and it all fits on the screen
            const holds = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches && whole.offsetHeight < window.innerHeight - 16;
            let end = 0; // where the page is once it has all been drawn, when it's held
            // The keyboard on a number: to the end, where the whole graph is in sight
            const onFocus = (e: FocusEvent) => {
                if (end && near() > 1.01 && (e.target as Element).matches("[aria-pressed]:focus-visible")) window.scrollTo({ top: end, behavior: "instant" as ScrollBehavior });
            };
            el.addEventListener("focusin", onFocus);
            const ctx = gsap.context(() => {
                gsap.set(all("[data-dot]"), { scale: 0 });
                if (holds) {
                    gsap.to(cam, { in: 1, ease: "power1.inOut", onUpdate: look, scrollTrigger: { trigger: whole, start: "top 55%", end: "center center", scrub: 0.5 } });
                    const film = gsap.timeline({
                        onUpdate: paint,
                        scrollTrigger: { trigger: whole, start: "center center", end: () => `+=${window.innerHeight * 1.8}`, pin: whole, anticipatePin: 1, scrub: 0.6, onRefresh: (self) => (end = self.end - 4) },
                    });
                    ORDER.forEach((_, k) => {
                        film.to(time, { x: mergeAt(k) + 0.4, duration: 1, ease: "sine.inOut" });
                        film.to({}, { duration: 0.3 }); // (long enough to see what it fixed)
                    });
                    film.to(time, { x: RIGHT, duration: 0.5, ease: "sine.inOut" });
                    film.to(cam, { out: 1, duration: 0.8, ease: "power2.inOut" }, "<");
                    film.to({}, { duration: 0.35 });
                } else {
                    gsap.to(time, {
                        x: RIGHT,
                        ease: "none",
                        onUpdate: paint,
                        scrollTrigger: {
                            trigger: el,
                            start: "top 78%",
                            end: "top 18%",
                            scrub: 0.7,
                            // drawn once, it stays: nothing here undraws under a visitor reading it
                            onLeave: (self) => {
                                self.kill(false, true);
                                gsap.to(time, { x: RIGHT, duration: Math.max(0.2, ((RIGHT - time.x) / 92) * 1.6), ease: "power1.out", overwrite: true, onUpdate: paint, onComplete: () => setDrawing(false) });
                            },
                        },
                    });
                }
            }, whole);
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
                el.removeEventListener("focusin", onFocus);
                window.clearTimeout(timer);
                gsap.killTweensOf([time, cam]);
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
        <section ref={root} aria-labelledby="merged-upstream" className="px-2 pb-8 pt-4 lg:pb-4">
            <h3 id="merged-upstream" data-sky-avoid className="font-display text-xl font-bold text-white">Merged upstream</h3>
            <div className="mt-1 lg:flex lg:items-baseline lg:justify-between lg:gap-6">
                <p data-sky-avoid className="text-sm text-neutral-300">Fixes and features of mine that are now part of other people&apos;s projects. <a href="/bugs" onClick={() => trackEvent("bugs_link", { from: "upstream" })} className="font-medium text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-[rgb(var(--accent-rgb))]">Run into the bugs yourself</a></p>
                {/* (up here on a wide screen, where the height is wanted for the rows) */}
                <PressHint className="hidden shrink-0 lg:flex" />
            </div>

            <div className="mt-5 overflow-hidden lg:mt-4 rounded-2xl border border-white/10 bg-neutral-950">
                <PressHint className="flex border-b border-white/10 px-[4%] py-3 lg:hidden" />
                <div ref={ref} className="relative overflow-clip">
                    <div ref={world} className="relative pb-7 pt-4 sm:pb-1.5" style={{ transformOrigin: "0 0" }}>
                    {UPSTREAM_PROJECTS.map((project) => (
                        <div key={project.name} data-row className="relative" style={{ height: ROW }}>
                            <p data-name className="absolute left-[4%] right-[4%] top-0 flex flex-wrap items-baseline gap-x-3">
                                <span className="font-display text-lg font-bold text-white">{project.name}</span>
                                <span className="text-xs text-neutral-400 sm:text-sm">{project.about}</span>
                            </p>

                            {/* the project's own line, with other people's commits on it */}
                            <span aria-hidden data-line className="absolute left-[4%] right-[4%] h-0.5 -translate-y-1/2 bg-gradient-to-r from-white/10 via-white/45 to-white/45" style={{ top: LINE }} />
                            {Array.from({ length: 16 }, (_, i) => 6 + i * 5.55).map((x) => (
                                <span key={x} aria-hidden data-dot={x} className="absolute -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-neutral-400" style={{ left: `${x}%`, top: LINE }} />
                            ))}
                            {/* from his first merge on, it carries his colour */}
                            {ORDER.filter((u) => u.project === project.name).slice(0, 1).map((u) => {
                                const from = mergeAt(ORDER.indexOf(u));
                                return <span key={u.pr} aria-hidden data-mine={from} className="absolute right-[4%] h-[3px] -translate-y-1/2 rounded-full bg-[rgb(var(--accent-rgb))] shadow-[0_0_10px_rgba(var(--accent-rgb),0.6)]" style={{ top: LINE, left: `${from}%` }} />;
                            })}
                            {/* now, moving along it */}
                            <span aria-hidden data-head className="absolute -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-full bg-white opacity-0 shadow-[0_0_18px_5px_rgba(255,255,255,0.6)]" style={{ top: LINE }}>
                                <span className="absolute right-1/2 top-1/2 h-1 w-28 -translate-y-1/2 rounded-full bg-gradient-to-l from-white/80 to-transparent" />
                            </span>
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
                                            <path d={branch(DIP)} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={on ? 4 : 3} className="transition-[stroke] duration-200" stroke={on ? "rgb(var(--accent-rgb))" : "rgba(var(--accent-rgb),0.6)"} />
                                        </svg>
                                        <button
                                            type="button"
                                            aria-pressed={on}
                                            disabled={!there}
                                            aria-label={`${u.project} pull request ${u.pr}`}
                                            onClick={() => {
                                                chose.current = true;
                                                setPicked(u.pr);
                                                trackEvent("upstream_pick", { pr: u.pr });
                                            }}
                                            className={"group absolute rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]"}
                                            style={{ left: `${from}%`, width: `calc(${to - from}% + 14px)`, top: LINE - 14, height: DIP + 50 }}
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
                                            {/* (on a phone two in a row would run into each other: the second goes lower) */}
                                            <span data-part={i} className={cn("absolute", i > 0 && ORDER[i - 1].project === u.project && "max-sm:mt-6")} style={{ left: "calc((100% - 14px) / 2)", top: DIP + 25 }}>
                                            <span
                                                className={cn("absolute -translate-x-1/2 rounded-full border px-2.5 py-1 font-mono text-xs font-medium leading-none transition-colors", on ? "border-[rgb(var(--accent-rgb))] bg-[rgb(var(--accent-rgb))] text-neutral-950" : "border-[rgba(var(--accent-rgb),0.6)] bg-[rgba(var(--accent-rgb),0.12)] text-white group-hover:bg-[rgba(var(--accent-rgb),0.35)]")}
                                            >
                                                #{u.pr}
                                            </span>
                                            </span>
                                        </button>
                                        <span aria-hidden data-tip={i} className="pointer-events-none absolute -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-full bg-[rgb(var(--accent-rgb))] opacity-0 shadow-[0_0_18px_6px_rgba(var(--accent-rgb),0.75)]" />
                                        {/* the merge's sparks */}
                                        <span aria-hidden className="pointer-events-none absolute" style={{ left: `${to}%`, top: LINE }}>
                                            {Array.from({ length: SPARKS }, (_, n) => (
                                                <span key={n} data-spark={i} className="absolute -ml-[2px] -mt-[2px] h-1 w-1 rounded-full bg-[rgb(var(--accent-rgb))] opacity-0 shadow-[0_0_6px_rgba(var(--accent-rgb),0.9)]" />
                                            ))}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                    </div>
                </div>

                {/* what the picked one changed */}
                <div aria-live={drawing ? "off" : "polite"} className="border-t border-white/10 px-[4%] py-4">
                    <div className="flex min-h-9 items-center justify-between gap-3 lg:-my-2">
                        <p className="flex min-w-0 items-center gap-2 text-sm text-neutral-300">
                            <span className="rounded-full bg-[rgb(var(--accent-rgb))] px-2.5 py-1 font-mono text-xs font-medium leading-none text-neutral-950">#{chosen.pr}</span>
                            {chosen.project}
                        </p>
                        {chosen.tryAt && (
                            <a href={`/bugs#${chosen.tryAt}`} onClick={() => trackEvent("bugs_link", { from: "upstream-panel", pr: chosen.pr })} className="inline-flex min-h-9 shrink-0 items-center rounded-lg bg-[rgb(var(--accent-rgb))] px-3.5 text-sm font-semibold text-neutral-950 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                                Try it yourself
                            </a>
                        )}
                    </div>
                    <p className="mt-2.5 text-base font-semibold leading-snug text-white">{chosen.fix}</p>
                    <dl className="mt-3 grid gap-3 md:grid-cols-2">
                        {[
                            { label: "Before", text: chosen.before, tone: "border-rose-400/35 bg-rose-950/20 text-rose-100", mark: "text-rose-300" },
                            { label: "After", text: chosen.after, tone: "border-emerald-400/35 bg-emerald-950/20 text-emerald-100", mark: "text-emerald-300" },
                        ].map((x) => (
                            <div key={x.label} className={cn("rounded-xl border px-4 py-3 md:min-h-[7rem]", x.tone)}>
                                <dt className={cn("text-xs font-semibold", x.mark)}>{x.label}</dt>
                                <dd className="mt-1.5 font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] [word-break:keep-all]">
                                    {/* (the code both share, quieter than what comes of it) */}
                                    {chosen.code?.map((line) => <span key={line} className="block text-neutral-400">{line}</span>)}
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
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
                        <p className="text-neutral-400">{chosen.note}</p>
                        <a href={chosen.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 rounded-sm font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-[rgb(var(--accent-rgb))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]">
                            See #{chosen.pr} on GitHub
                            <IconArrowUpRight className="h-4 w-4" aria-hidden />
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}
