"use client";
import { useEffect, useRef, useState } from "react";
import { makePainter } from "@/app/star/paint";
import { onBeat } from "@/lib/calm";
import { EARTHS, earthAt, pageAt, skyAt, sunAt, type PageState } from "@/lib/future";
import { gsap, useMotion } from "@/lib/motion";

// What the far future looks like (future.tsx): the sky, the Sun (painted live, as the
// visitors' star is), the Earth, each of its faces over the last, and what's left of this
// site. `years` is a ref: the slider moves it many times a second, and React needn't know.

type Years = React.RefObject<number>;

/** Runs `step` as the page's other slow motion runs, and at once whenever the slider moves. */
function useYears(years: Years, step: (y: number) => void) {
    const latest = useRef(step);
    latest.current = step;
    useEffect(() => {
        let was = -1;
        return onBeat(() => {
            if (years.current === was) return;
            was = years.current;
            latest.current(was);
        }, () => years.current !== was);
    }, [years]);
}

function Sun({ years }: { years: Years }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const cv = canvas.current;
        const painter = cv && makePainter(cv);
        if (!painter) return;
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const undo = onBeat((now) => {
            const s = sunAt(years.current);
            const wide = cv.clientWidth > cv.clientHeight;
            // (a giant, it comes in from the corner toward the middle)
            const near = Math.min(1, s.radius / 0.7);
            painter.paint(
                { x: (wide ? 0.93 : 0.86) - near * 0.13, y: (wide ? 0.85 : 0.8) - near * 0.22, radius: s.radius * (wide ? 1 : 0.62), glow: s.glow.map((v) => v * s.light) as [number, number, number], failing: 0, birth: s.light > 0.004 ? 1 : 0.999, nova: s.nova, violent: 0.16, after: [0.75, 0.85, 1] },
                calm ? 30 : now / 1000,
            );
            cv.style.opacity = s.light > 0.004 ? "1" : "0";
        });
        return () => {
            undo();
            painter.dispose();
        };
    }, [years]);
    return <canvas ref={canvas} className="absolute inset-0 h-full w-full" />;
}

function Earth({ years }: { years: Years }) {
    const box = useRef<HTMLDivElement>(null);
    useYears(years, (y) => {
        const { faces, there } = earthAt(y);
        if (!box.current) return;
        box.current.style.opacity = String(there);
        [...box.current.children].forEach((el, i) => ((el as HTMLElement).style.opacity = String(faces[i])));
    });
    return (
        <div ref={box} className="absolute left-1/2 top-[43%] aspect-square w-[min(64vw,38vh)] -translate-x-1/2 -translate-y-1/2 lg:left-[63%] lg:top-[47%] lg:w-[min(38vw,60vh)]">
            {EARTHS.map((e, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={e} src={`/future/earth-${e}.webp`} alt="" className="absolute inset-0 h-full w-full" style={{ opacity: i ? 0 : 1 }} />
            ))}
        </div>
    );
}

function Sky({ years }: { years: Years }) {
    const [a, b] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
    useYears(years, (y) => {
        const { moved, light } = skyAt(y);
        if (a.current) a.current.style.opacity = String((1 - moved) * light * 0.75);
        if (b.current) b.current.style.opacity = String(moved * light * 0.75);
    });
    const sky = "absolute inset-0 bg-[url(/arcade/sky.jpg)] bg-[length:max(230vw,2600px)_auto]";
    return (
        <>
            <div ref={a} className={`${sky} bg-[position:64%_44%]`} style={{ opacity: 0.75 }} />
            {/* (another part of it, turned about: stars that nobody has named) */}
            <div ref={b} className={`${sky} -scale-x-100 bg-[position:22%_57%]`} style={{ opacity: 0 }} />
        </>
    );
}

/** The page while it's still on a screen. */
const ON_SCREEN: Partial<Record<PageState, string>> = {
    online: "",
    expired: "grayscale-[0.7] brightness-[0.45] blur-[1.5px]",
    screenshot: "sepia-[0.3] saturate-[0.7] contrast-[0.85] brightness-[0.85]",
};

/** How what's left of it comes into each state. */
const CHANGE: Record<PageState, (el: HTMLElement) => gsap.core.Animation> = {
    online: (el) => gsap.from(el, { scale: 0.92, opacity: 0, duration: 0.6, ease: "power2.out" }),
    expired: (el) => gsap.fromTo(el, { x: -7 }, { x: 0, duration: 0.6, ease: "elastic.out(1.6,0.18)" }),
    screenshot: (el) => gsap.from(el, { scale: 1.12, filter: "brightness(3)", duration: 0.55, ease: "power2.out" }),
    print: (el) => gsap.from(el, { y: -60, rotate: -13, opacity: 0, duration: 0.9, ease: "power2.out" }),
    torn: (el) => gsap.fromTo(el, { rotate: 3, skewX: 4 }, { rotate: 0, skewX: 0, duration: 1.1, ease: "elastic.out(1.2,0.3)" }),
    mud: (el) => gsap.from(el, { y: 26, scale: 0.95, filter: "brightness(0.35)", duration: 1, ease: "power2.out" }),
    fossil: (el) => gsap.from(el, { y: -26, rotate: 6, duration: 0.8, ease: "bounce.out" }),
};
// (asked for as the page opens, so none of them is late)
const THINGS = ["print", "torn", "mud", "fossil"] as const;

/** The site: its page, what a browser says in its place, a screenshot; then a print of it, torn, in mud, and stone. */
function Site({ years }: { years: Years }) {
    const [box, inner] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
    const [state, setState] = useState<PageState>("online");
    useYears(years, (y) => {
        const p = pageAt(y);
        setState(p.state);
        if (box.current) box.current.style.opacity = String(p.shows);
    });
    useMotion(inner, (el) => void CHANGE[state](el), state);
    const screen = ON_SCREEN[state];
    return (
        <div ref={box} className="absolute right-4 top-[52%] w-[44vw] max-w-[210px] -rotate-3 lg:bottom-[21vh] lg:right-[3.5vw] lg:top-auto lg:w-[min(25vw,37vh)] lg:max-w-none">
            <div ref={inner}>
                {screen !== undefined && (
                    <div className={`relative aspect-[1.53] overflow-hidden rounded-[4px] bg-[#0a0a0b] shadow-[0_20px_40px_-8px_rgba(0,0,0,0.9)] ${state === "screenshot" ? "border-[5px] border-[#d9d0bd]" : "border border-white/15"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/future/page.webp" alt="" className={`h-full w-full object-cover ${screen}`} />
                        {state === "expired" && <p className="absolute inset-0 grid place-items-center text-center text-[13px] font-medium leading-snug text-white">This site can&apos;t be reached</p>}
                    </div>
                )}
                {THINGS.map((t) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={t} src={`/future/${t}.webp`} alt="" className={state === t ? "w-full drop-shadow-[0_18px_22px_rgba(0,0,0,0.75)]" : "hidden"} />
                ))}
            </div>
        </div>
    );
}

export function Scene({ years }: { years: Years }) {
    return (
        <div aria-hidden data-enter className="absolute inset-0 overflow-hidden">
            <Sky years={years} />
            <Sun years={years} />
            <Earth years={years} />
            <Site years={years} />
            {/* the words stay readable, even beside a red giant */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90 lg:bg-gradient-to-r lg:from-black/85 lg:via-black/35 lg:via-[38%] lg:to-transparent lg:to-[62%]" />
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/90 to-transparent" />
        </div>
    );
}
