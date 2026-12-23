"use client";
import { useEffect } from "react";

// The wheel moves the page in one continuous glide (Lenis) instead of steps. For
// a mouse or trackpad only: touch screens already glide, and reduced motion keeps
// the browser's own scrolling. It runs only while the page is moving, and gives
// way to everything else that scrolls or holds the page (below).

/** Is the page being held still: the solar system view, the asteroid game, a menu or dialog? */
const held = () => {
    const { documentElement: html, body } = document;
    return html.style.overflow === "hidden" || body.style.overflow === "hidden" || body.hasAttribute("data-scroll-locked");
};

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
                virtualScroll: ({ event }) => !event.defaultPrevented && !held(),
            });
            // A press or a key ends the glide where it is, so a link, the rocket or a
            // section jump, which move the page themselves, never pull against it
            const rest = () => lenis.isScrolling === "smooth" && lenis.reset();
            window.addEventListener("pointerdown", rest, true);
            window.addEventListener("keydown", rest, true);
            stop = () => {
                window.removeEventListener("pointerdown", rest, true);
                window.removeEventListener("keydown", rest, true);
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
