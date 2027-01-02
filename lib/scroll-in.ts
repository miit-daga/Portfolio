import type { RefObject } from "react";
import { gsap, useMotion } from "@/lib/motion";

// What waits for the scroll, apart from the rest of the moving (lib/motion.ts). The
// browser says when it has been reached: GSAP's ScrollTrigger, once registered, asks for
// every frame for as long as the site is open, on every page gone to afterwards as well.

/** Plays `move` once the top of `el` is `line` of the way down the screen, or already above that. Returns its undo. */
export function playWhenReached(el: Element, line: number, move: { play: () => unknown }) {
    let seen: IntersectionObserver;
    const stop = () => {
        seen.disconnect();
        window.removeEventListener("resize", watch);
    };
    const watch = () => {
        seen?.disconnect();
        seen = new IntersectionObserver(
            ([e]) => {
                if (!e.isIntersecting) return;
                stop();
                move.play();
            },
            { rootMargin: `1000000px 0px -${Math.round(window.innerHeight * (1 - line))}px 0px` },
        );
        seen.observe(el);
    };
    watch();
    window.addEventListener("resize", watch);
    return stop;
}

/** What comes up as it's scrolled to, one after another. */
export function useScrollIn(box: RefObject<HTMLElement | null>, items: string, on: string | number | boolean = "") {
    useMotion(box, (el) => {
        const found = el.querySelectorAll(items);
        if (!found.length) return;
        return playWhenReached(el, 0.88, gsap.from(found, { y: 26, opacity: 0, duration: 0.6, ease: "power2.out", stagger: 0.07, paused: true }));
    }, on);
}
