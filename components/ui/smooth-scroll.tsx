"use client";
import { useEffect } from "react";

// The wheel moves the page in one continuous glide (Lenis) instead of steps. Lenis
// alone eases out of each step but starts it at full speed, a small kick every time;
// so each step is also let in gradually, and the speed itself never jumps. For
// a mouse or trackpad only: touch screens already glide, and reduced motion keeps
// the browser's own scrolling. It runs only while the page is moving, and gives
// way to everything else that scrolls or holds the page (below).

/** Is the page being held still: the solar system view, the asteroid game, a menu or dialog? */
const held = () => {
    const { documentElement: html, body } = document;
    return html.style.overflow === "hidden" || body.style.overflow === "hidden" || body.hasAttribute("data-scroll-locked");
};

const FARTHER = 1.3; // how far a step goes, against the browser's own
const LERP = 0.115; // how closely the page follows (higher is tighter; Lenis's own is 0.1)
const LET_IN = 0.08; // seconds: how gradually a step of the wheel is let in

export function SmoothScroll() {
    useEffect(() => {
        const fits = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
        let stop: (() => void) | null = null;
        let gone = false;

        const start = async () => {
            const { default: Lenis } = await import("lenis");
            if (gone || stop || !fits.matches) return;
            const lenis = new Lenis({
                autoRaf: true, // (its frames stop with the page)
                allowNestedScroll: true, // (Mission Control's chat, the command menu's list)
                lerp: LERP,
                virtualScroll: (data) => {
                    if (data.event.defaultPrevented || held()) return false;
                    if (data.event.type !== "wheel" || data.event.ctrlKey || !data.deltaY) return true;
                    // a sliver of the step now, the rest over the next frames
                    const step = data.deltaY * FARTHER;
                    data.deltaY = step * 0.05;
                    queueMicrotask(() => {
                        // (Lenis has left it alone: something inside the page is scrolling, not the page)
                        if (!data.event.defaultPrevented) return;
                        if (Math.sign(step) !== Math.sign(left)) left = 0;
                        left += step * 0.95;
                        if (!frame) {
                            last = performance.now();
                            frame = requestAnimationFrame(letIn);
                        }
                    });
                    return true;
                },
            });
            let left = 0; // still to be let in, in pixels
            let frame = 0;
            let last = 0;
            const letIn = (now: number) => {
                const part = left * (1 - Math.exp(-Math.max(1, now - last) / 1000 / LET_IN));
                last = now;
                const go = Math.abs(left) < 0.5 ? left : part;
                left -= go;
                lenis.scrollTo(lenis.targetScroll + go, { programmatic: false, lerp: LERP });
                frame = left ? requestAnimationFrame(letIn) : 0;
            };
            const drop = () => {
                left = 0;
                cancelAnimationFrame(frame);
                frame = 0;
            };
            // A press or a key ends the glide where it is, so a link, the rocket or a
            // section jump, which move the page themselves, never pull against it
            const rest = () => {
                drop();
                if (lenis.isScrolling === "smooth") lenis.reset();
            };
            window.addEventListener("pointerdown", rest, true);
            window.addEventListener("keydown", rest, true);
            stop = () => {
                window.removeEventListener("pointerdown", rest, true);
                window.removeEventListener("keydown", rest, true);
                drop();
                lenis.destroy();
                stop = null;
            };
        };
        const check = () => (fits.matches ? void start() : stop?.());
        check();
        fits.addEventListener("change", check);
        return () => {
            gone = true;
            fits.removeEventListener("change", check);
            stop?.();
        };
    }, []);
    return null;
}
