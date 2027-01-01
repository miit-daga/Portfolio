"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { gsap, isCalm, useMotion } from "@/lib/motion";
import { LASTS, isGone, letterEnds, writtenIn, type Written } from "@/lib/lasting";

// A line of the visitor's own, left for the far future: it loses its letters as time goes
// on. And a few things everyone knows, each going out when its time comes.

const LONGEST = 60;
const LOOKS: Record<Written, { look: string; says: string }> = {
    screen: { look: "text-white", says: "" },
    ink: { look: "font-serif italic text-[#eadcbc]", says: "Your line, in ink" },
    mud: { look: "font-serif italic text-[#b39468]", says: "What the mud has kept of your line" },
    clay: { look: "font-serif text-[#a07d5c] [text-shadow:0_1px_0_rgba(255,255,255,0.18),0_-1px_0_#000]", says: "What's pressed into the clay" },
    stone: { look: "font-serif text-[#9a9ca3] [text-shadow:0_1px_0_rgba(255,255,255,0.2),0_-1px_1px_#000]", says: "What the stone has kept" },
    gone: { look: "", says: "Of your line, there's nothing left." },
};

function Letters({ line, years, look }: { line: string; years: number; look: string }) {
    const box = useRef<HTMLParagraphElement>(null);
    const ends = useMemo(() => letterEnds(line), [line]);
    const was = useRef<boolean[]>([]);
    useEffect(() => {
        const all = box.current?.querySelectorAll<HTMLElement>("[data-letter]");
        if (!all) return;
        const fallen = ends.map((e) => isGone(e, years));
        const quick = isCalm() ? 0 : 1;
        all.forEach((el, i) => {
            if (fallen[i] === (was.current[i] ?? false)) return;
            if (fallen[i]) gsap.to(el, { y: 34, rotate: gsap.utils.random(-70, 70), opacity: 0, duration: 0.8 * quick, delay: Math.random() * 0.35 * quick, ease: "power2.in", overwrite: true });
            else gsap.to(el, { y: 0, rotate: 0, opacity: 1, duration: 0.3 * quick, overwrite: true });
        });
        was.current = fallen;
    }, [ends, years]);
    return (
        <p ref={box} className={`text-[clamp(1.25rem,2.3vw,1.9rem)] leading-snug transition-colors duration-700 ${look}`}>
            {/* (read out in place of the letters, which are hidden from screen readers) */}
            <span className="sr-only">{[...line].map((c, i) => (isGone(ends[i], years) ? " " : c)).join("")}</span>
            {line.split(/(?<= )/).map((word, w, words) => {
                // (each word keeps together, whatever it has lost)
                const from = [...words.slice(0, w).join("")].length;
                return (
                    <span key={from} aria-hidden className="inline-block">
                        {[...word].map((c, i) => <span key={`${from + i}${c}`} data-letter className="inline-block whitespace-pre">{c}</span>)}
                    </span>
                );
            })}
        </p>
    );
}

/** Written while it's still today; read afterwards. */
export function YourLine({ years }: { years: number }) {
    const [line, setLine] = useState("I was here.");
    const now = writtenIn(years);
    const { look, says } = LOOKS[now];
    if (now === "screen") {
        return (
            <label className="mt-3 block max-w-md text-sm text-neutral-300 lg:mt-5 [@media(max-height:760px)]:lg:mt-2">
                Leave a line, and see how long it lasts
                <input value={line} maxLength={LONGEST} onChange={(e) => setLine(e.target.value)} className="mt-1.5 block h-11 w-full rounded-lg border border-white/25 bg-black/60 px-3.5 text-base text-white focus:border-amber-200 focus:outline-none" />
            </label>
        );
    }
    if (!line.trim()) return null;
    return (
        <div className="mt-3 max-w-md lg:mt-5 [@media(max-height:760px)]:lg:mt-2">
            <p className="text-sm text-neutral-400">{says}</p>
            {now !== "gone" && <Letters line={line} years={years} look={look} />}
        </div>
    );
}

function Thing({ name, gone }: { name: string; gone: boolean }) {
    const box = useRef<HTMLLIElement>(null);
    useMotion(box, (el) => {
        if (gone) gsap.fromTo(el, { backgroundColor: "rgba(251,146,60,0.9)", scale: 1.12 }, { backgroundColor: "rgba(0,0,0,0)", scale: 1, duration: 1.1, ease: "power2.out" });
    }, gone);
    return <li ref={box} className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-[13px] transition-[color,border-color] duration-500 ${gone ? "border-white/10 text-neutral-500 line-through" : "border-amber-100/40 bg-black/50 text-amber-50"}`}>{name}</li>;
}

/** What's still around, and what isn't. */
export function StillAround({ years }: { years: number }) {
    const box = useRef<HTMLUListElement>(null);
    const gone = LASTS.filter((l) => isGone(l.till, years)).length;
    // (on a phone they're in a row that slides: the next to go is kept in sight)
    useEffect(() => {
        const [ul, next] = [box.current, box.current?.children[Math.max(0, gone - 1)] as HTMLElement | undefined];
        if (ul && next) ul.scrollTo({ left: next.offsetLeft - 20, behavior: "smooth" });
    }, [gone]);
    return (
        <div data-enter className="mb-3">
            <p className="mb-1.5 text-sm text-neutral-300">{gone === LASTS.length ? "Nothing's left" : "Still around"}</p>
            <ul ref={box} className="relative flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                {LASTS.map((l) => <Thing key={l.name} name={l.name} gone={isGone(l.till, years)} />)}
            </ul>
        </div>
    );
}
