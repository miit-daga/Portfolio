"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import "./experiments.css";
import { onBeat } from "@/lib/calm";
import { gsap, isCalm, useEntrance } from "@/lib/motion";
import { nearestPages } from "@/lib/nearest-page";
import { fallIn } from "./_lost/fall";
import { makeHole, type Film, type Place } from "./_lost/hole";

// The page for an address that isn't here: a black hole, drawn live (./_lost/hole.ts), takes
// what was typed in, letter by letter, and below are the pages it may have been meant for.

const LONGEST = 26; // letters of the address shown
const WIDE = 1024;

const placeIn = (w: number, h: number): Place => (w >= WIDE ? { x: w * 0.66, y: h * 0.47, unit: Math.min(w * 0.66, h * 1.12), roll: -0.22 } : { x: w * 0.5, y: h * 0.27, unit: w * 1.12, roll: -0.22 });

/** What was typed, as it was typed. */
function wholeOf(path: string) {
    const typed = path.replace(/^\/+/, "");
    try {
        return decodeURIComponent(typed);
    } catch {
        return typed; // (as it is, then)
    }
}
/** The same, no longer than there's room for. */
function typedOf(path: string) {
    const typed = wholeOf(path);
    const letters = [...typed];
    return letters.length > LONGEST ? [...letters.slice(0, LONGEST - 1), "…"] : letters;
}

/** The hole, and the letters going into it. */
function useHole(layer: React.RefObject<HTMLDivElement | null>, address: React.RefObject<HTMLParagraphElement | null>, typed: string) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [cannot, setCannot] = useState(false);
    useEffect(() => {
        const cv = canvas.current;
        if (!typed || !cv || !layer.current) return;
        const calm = isCalm();
        const film: Film = { open: calm ? 1 : 0, flare: 0, sky: calm ? 1 : 0 };
        let still = false; // (under reduced motion it's drawn once, and again when the stars are in)
        const hole = makeHole(cv, () => {
            still = false;
            if (!calm) gsap.to(film, { sky: 1, duration: 2.5 });
        });
        if (!hole) return setCannot(true);
        const aim = () => {
            still = false;
            hole.aim(placeIn(cv.clientWidth, cv.clientHeight));
        };
        aim();
        const lost = () => {
            film.flare = Math.min(1.6, film.flare + 0.8);
            gsap.to(film, { flare: 0, duration: 1.5, ease: "power2.out", overwrite: "auto" });
        };
        let begun = false;
        const all = gsap.context(() => {});
        const begin = () => {
            begun = true;
            const letters = [...(address.current?.querySelectorAll<HTMLElement>("[data-letter]") ?? [])];
            all.add(() => {
                gsap.to(film, { open: 1, duration: 2.6, ease: "power2.out" });
                gsap.delayedCall(1.7, () => all.add(() => void fallIn(letters, layer.current!, placeIn(cv.clientWidth, cv.clientHeight), lost)));
            });
        };
        const stop = onBeat((now) => {
            if (still) return;
            const drawn = hole.step(film, calm ? 40 : 40 + now / 1000);
            still = calm && drawn;
            if (drawn && !begun && !calm) begin();
        }, () => (calm ? !still : !begun || gsap.isTweening(film)));
        window.addEventListener("resize", aim);
        const box = layer.current;
        return () => {
            stop();
            window.removeEventListener("resize", aim);
            all.revert();
            gsap.killTweensOf(film);
            box.replaceChildren();
            hole.dispose();
        };
    }, [layer, address, typed]);
    return { canvas, cannot };
}

function Suggestions({ typed }: { typed: string }) {
    const { sure, places } = nearestPages(typed);
    return (
        <div data-enter className="mt-7">
            <p className="text-[15px] text-neutral-400">{sure ? "You may have meant" : "Try one of these"}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
                {places.map((p, i) => (
                    <li key={p.href}>
                        <a
                            href={p.href}
                            className={`grid h-11 place-items-center rounded-lg px-5 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${sure && i === 0 ? "bg-amber-100 font-semibold text-neutral-950 hover:bg-white" : "border border-white/25 bg-black/50 text-white hover:border-white/60"}`}
                        >
                            {p.title}
                        </a>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function NotFoundPage() {
    const path = usePathname();
    const page = useRef<HTMLDivElement>(null);
    const layer = useRef<HTMLDivElement>(null);
    const address = useRef<HTMLParagraphElement>(null);
    // (the page as sent is one page for every wrong address: which one, only the browser knows)
    const [typed, setTyped] = useState<string[]>([]);
    useEffect(() => setTyped(typedOf(path)), [path]);
    const { canvas, cannot } = useHole(layer, address, typed.join(""));
    useEntrance(page);
    return (
        <main ref={page} className="relative min-h-dvh overflow-hidden bg-black text-white">
            {cannot ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/lost/hole.webp" alt="" className="absolute left-1/2 top-[27%] w-[130vw] max-w-none -translate-x-1/2 -translate-y-1/2 lg:left-[66%] lg:top-[47%] lg:w-[72vw]" />
            ) : (
                <canvas key={typed.join("")} ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
            )}
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black via-black/70 via-35% to-transparent to-60% lg:bg-gradient-to-r lg:from-black/85 lg:via-black/35 lg:via-35% lg:to-transparent lg:to-55%" />
            <div className="relative flex min-h-dvh max-w-xl flex-col justify-end px-5 pb-10 pt-[52dvh] md:px-8 lg:justify-center lg:py-16 lg:pl-[max(2rem,6vw)]">
                <p ref={address} data-enter className="font-mono text-lg text-neutral-300 [overflow-wrap:anywhere] lg:text-[1.7rem]">
                    <span className="text-neutral-500">miitdaga.in/</span>
                    <span className="sr-only">{typed.join("")}</span>
                    <span aria-hidden>
                        {typed.map((l, i) => (
                            <span key={i} data-letter className="inline-block whitespace-pre text-white">
                                {l}
                            </span>
                        ))}
                    </span>
                </p>
                <h1 data-enter="title" className="mt-3 font-display text-[clamp(2.5rem,5.4vw,4.6rem)] font-bold leading-[0.98] tracking-tight">
                    There&apos;s no page here
                </h1>
                <p data-enter className="mt-4 max-w-md text-base leading-relaxed text-neutral-300 lg:text-lg">
                    It has moved, or there&apos;s a slip in the address. Either way, it isn&apos;t coming back out of there.
                </p>
                <Suggestions typed={typed.length ? wholeOf(path) : ""} />
                <p data-enter className="mt-6">
                    <a href="/" className="rounded-sm text-[15px] text-neutral-300 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                        Go to the home page
                    </a>
                </p>
            </div>
            <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" />
        </main>
    );
}
