"use client";
import { useEffect, useRef, useState } from "react";
import { makePainter } from "@/app/star/paint";
import { onBeat } from "@/lib/calm";
import { EARTHS, MOMENTS, earthAt, momentIn, skyAt, sunAt, type Left } from "@/lib/future";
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
    const sky = "absolute inset-0 bg-[url(/arcade/sky.webp)] bg-[length:max(230vw,2600px)_auto]";
    return (
        <>
            <div ref={a} className={`${sky} bg-[position:64%_44%]`} style={{ opacity: 0.75 }} />
            {/* (another part of it, turned about: stars that nobody has named) */}
            <div ref={b} className={`${sky} -scale-x-100 bg-[position:22%_57%]`} style={{ opacity: 0 }} />
        </>
    );
}

/** The page while it's still on a screen: which one, and how it looks. */
const ON_SCREEN: Partial<Record<Left, { src: string; look: string; frame: string }>> = {
    online: { src: "page", look: "", frame: "border border-white/15" },
    arrived: { src: "arrived", look: "", frame: "border border-white/15" },
    expired: { src: "page", look: "grayscale-[0.7] brightness-[0.45] blur-[1.5px]", frame: "border border-white/15" },
    screenshot: { src: "page", look: "sepia-[0.3] saturate-[0.7] contrast-[0.85] brightness-[0.85]", frame: "border-[5px] border-[#d9d0bd]" },
};

/** How each comes in. */
const CHANGE: Record<Left, gsap.TweenVars> = {
    online: { scale: 0.92, opacity: 0, duration: 0.6, ease: "power2.out" },
    arrived: { filter: "brightness(2.6)", scale: 1.05, duration: 0.8, ease: "power2.out" },
    expired: { x: -9, duration: 0.6, ease: "elastic.out(1.6,0.18)" },
    screenshot: { scale: 1.12, filter: "brightness(3)", duration: 0.55, ease: "power2.out" },
    print: { y: -60, rotate: -13, opacity: 0, duration: 0.9, ease: "power2.out" },
    torn: { rotate: 5, skewX: 5, duration: 1.1, ease: "elastic.out(1.2,0.3)" },
    mud: { y: 26, scale: 0.95, filter: "brightness(0.35)", duration: 1, ease: "power2.out" },
    under: { y: -12, filter: "brightness(0.5)", duration: 1, ease: "power2.out" },
    clay: { scaleY: 1.14, filter: "saturate(1.8) brightness(0.6)", duration: 1.1, ease: "power2.inOut" },
    fossil: { y: -26, rotate: 6, duration: 0.8, ease: "bounce.out" },
    cliff: { y: 90, opacity: 0, duration: 1, ease: "power3.out" },
    split: { y: 54, rotate: -9, duration: 1.1, ease: "back.out(1.6)" },
    worn: { x: -34, opacity: 0, filter: "blur(5px)", duration: 1.2, ease: "power2.out" },
    sand: { scaleY: 0.4, scaleX: 1.15, opacity: 0, filter: "blur(4px)", duration: 1.2, ease: "power2.out" },
    lava: { filter: "brightness(0.05)", duration: 1.5, ease: "power2.in" },
    gas: { scale: 0.3, opacity: 0, filter: "brightness(3)", duration: 1.1, ease: "power2.out" },
    cloud: { scale: 0.25, opacity: 0, filter: "brightness(2.5)", duration: 2.4, ease: "power2.out" },
    grain: { scale: 2.6, opacity: 0, rotate: -50, duration: 2, ease: "power2.out" },
    dark: { filter: "brightness(9)", duration: 2.4, ease: "power2.out" },
};

/** What's left of the site: its page, what a browser says in its place, a print of it; then mud, stone, sand, and on. */
function Site({ years }: { years: Years }) {
    const inner = useRef<HTMLDivElement>(null);
    const [i, setI] = useState(0);
    useYears(years, (y) => setI(momentIn(y)));
    const { left } = MOMENTS[i];
    useMotion(inner, (el) => void gsap.from(el, CHANGE[left]), left);
    const screen = ON_SCREEN[left];
    // (the ones on either side are asked for now, so that neither is late)
    const near = MOMENTS.slice(Math.max(0, i - 1), i + 3).map((m) => m.left).filter((l) => !ON_SCREEN[l]);
    return (
        <div className="absolute right-4 top-[41%] w-[40vw] max-w-[210px] -rotate-3 lg:bottom-[21vh] lg:right-[3.5vw] lg:top-auto lg:w-[min(25vw,37vh)] lg:max-w-none">
            <div ref={inner}>
                {screen && (
                    <div className={`relative aspect-[1.53] overflow-hidden rounded-[4px] bg-[#0a0a0b] shadow-[0_20px_40px_-8px_rgba(0,0,0,0.9)] ${screen.frame}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/future/${screen.src}.webp`} alt="" className={`h-full w-full object-cover ${screen.look}`} />
                        {left === "expired" && <p className="absolute inset-0 grid place-items-center text-center text-[13px] font-medium leading-snug text-white">This site can&apos;t be reached</p>}
                    </div>
                )}
                {near.map((l) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={l} src={`/future/${l}.webp`} alt="" className={l !== left ? "hidden" : i < MOMENTS.findIndex((m) => m.left === "lava") ? "w-full drop-shadow-[0_18px_22px_rgba(0,0,0,0.75)]" : "w-full"} />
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
