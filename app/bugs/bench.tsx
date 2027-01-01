"use client";
import { useRef, type ReactNode } from "react";
import { IconArrowUpRight } from "@tabler/icons-react";
import { gsap, riseWords, useMotion } from "@/lib/motion";
import { useScrollIn } from "@/lib/scroll-in";

// What the benches share: the story, the switch between before and after, and the
// lines of code that made the difference.

export type Fix = { /** where a link lands, when it isn't the project's name */ id?: string; project: string; about: string; title: string; story: string; pr: number; href: string; rgb: string; diff: [sign: "+" | "-" | " ", code: string][]; tail: string };

function Switch({ fixed, onFix, name, mine }: { fixed: boolean; onFix: (v: boolean) => void; name: string; mine: string }) {
    return (
        <div role="group" aria-label={`${name}, before or after the ${mine}`} className="flex w-full max-w-sm rounded-xl bg-white/10 p-1">
            {[false, true].map((v) => (
                <button key={String(v)} type="button" aria-pressed={fixed === v} onClick={() => onFix(v)} className={`h-11 flex-1 rounded-lg text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${fixed === v ? (v ? "bg-emerald-300 text-neutral-950" : "bg-rose-300 text-neutral-950") : "text-neutral-200 hover:text-white"}`}>
                    {v ? `With my ${mine}` : `Before my ${mine}`}
                </button>
            ))}
        </div>
    );
}

const TONE = { "+": "bg-emerald-400/15 text-emerald-100", "-": "bg-rose-400/15 text-rose-100", " ": "text-neutral-400" } as const;
/** The change itself, as it is in the pull request. */
function Diff({ fix, mine }: { fix: Fix; mine: string }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => void gsap.from(el.querySelectorAll("code > span"), { opacity: 0, x: -14, duration: 0.4, ease: "power2.out", stagger: 0.07 }));
    return (
        <div ref={box}>
            <p className="text-sm text-neutral-300">{mine === "fix" ? "All it took" : "At the heart of it"}</p>
            <pre className="mt-2 rounded-lg bg-black/60 py-2.5 text-[13px] leading-relaxed"><code className="block">{fix.diff.map(([sign, code]) => <span key={code} className={`block whitespace-pre-wrap py-px pl-8 pr-3.5 -indent-5 [overflow-wrap:anywhere] ${TONE[sign]}`}>{sign} {code}</span>)}</code></pre>
            <p className="mt-2.5 max-w-md text-[15px] leading-snug text-neutral-300">{fix.tail}</p>
            <a href={fix.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1 text-[15px] font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
                See #{fix.pr} on GitHub <IconArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
        </div>
    );
}

type BenchProps = { fix: Fix; fixed: boolean; onFix: (v: boolean) => void; /** what it's called: not all of them are fixes */ mine?: string; children: ReactNode };
export function Bench({ fix, fixed, onFix, mine = "fix", children }: BenchProps) {
    const box = useRef<HTMLElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    useScrollIn(box, "[data-up]");
    useMotion(title, (el) => void gsap.timeline({ scrollTrigger: { trigger: el, start: "top 85%", once: true } }).add(riseWords(el, { each: 0.05 })));
    return (
        <section ref={box} id={fix.id ?? fix.project.toLowerCase()} style={{ ["--c" as string]: fix.rgb }} className="scroll-mt-6 border-t border-white/10 py-14 lg:grid lg:min-h-[86dvh] lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-center lg:gap-14 lg:py-20">
            <div>
                <p data-up className="text-base"><span className="font-semibold text-[rgb(var(--c))]">{fix.project}</span><span className="text-neutral-400">, {fix.about}</span></p>
                <h2 ref={title} className="mt-2 font-display text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold leading-[1.03] tracking-tight">{fix.title}</h2>
                <p data-up className="mt-3 max-w-md text-[17px] leading-snug text-neutral-200">{fix.story}</p>
                <div data-up className="mt-5"><Switch fixed={fixed} onFix={onFix} name={fix.project} mine={mine} /></div>
                <div className="mt-5 hidden min-h-[17rem] lg:block">{fixed && <Diff fix={fix} mine={mine} />}</div>
            </div>
            <div data-up className="mt-6 min-w-0 lg:mt-0">{children}</div>
            <div className="mt-6 lg:hidden">{fixed && <Diff fix={fix} mine={mine} />}</div>
        </section>
    );
}

/** A number on its tile: it drops in as it changes, and turns rose when it's wrong. */
export function Figure({ label, text, wrong, size, drop }: { label: string; text: string | number; wrong: boolean; /** how big the number is written */ size: string; /** how far above itself it drops from, in percent of it */ drop: number }) {
    const n = useRef<HTMLParagraphElement>(null);
    useMotion(n, (el) => void gsap.from(el, { yPercent: -drop, opacity: 0, duration: 0.4, ease: "back.out(2)" }), text);
    return (
        <div className={`flex-1 rounded-xl px-4 py-3.5 transition-colors ${wrong ? "bg-rose-500/20" : "bg-white/5"}`}>
            <p className="text-sm text-neutral-300">{label}</p>
            <p ref={n} className={`font-display font-bold tabular-nums tracking-tight ${size} ${wrong ? "text-rose-300" : ""}`}>{text}</p>
        </div>
    );
}

export const PRESS = "min-h-11 rounded-lg border border-white/25 px-4 text-[15px] font-medium text-white transition-colors hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40 disabled:hover:border-white/25";
export const PANEL = "overflow-hidden rounded-2xl border border-white/15 bg-[#0c0e12]";
