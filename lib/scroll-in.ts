import type { RefObject } from "react";
import { gsap, useMotion } from "@/lib/motion";

// What waits for the scroll, apart from the rest of the moving (lib/motion.ts). The
// browser says when it has been reached: GSAP's ScrollTrigger, once registered, asks for
// every frame for as long as the site is open, on every page gone to afterwards as well.

/** What comes up as it's scrolled to, one after another. */
export function useScrollIn(box: RefObject<HTMLElement | null>, items: string, on: string | number | boolean = "") {
    useMotion(box, (el) => {
        const found = el.querySelectorAll(items);
        if (!found.length) return;
        const rise = gsap.from(found, { y: 26, opacity: 0, duration: 0.6, ease: "power2.out", stagger: 0.07, paused: true });
        let seen: IntersectionObserver;
        // once its top is 88% of the way down the screen, or already above that
        const watch = () => {
            seen?.disconnect();
            seen = new IntersectionObserver(
                ([e]) => {
                    if (!e.isIntersecting) return;
                    stop();
                    rise.play();
                },
                { rootMargin: `1000000px 0px -${Math.round(window.innerHeight * 0.12)}px 0px` },
            );
            seen.observe(el);
        };
        const stop = () => {
            seen.disconnect();
            window.removeEventListener("resize", watch);
        };
        watch();
        window.addEventListener("resize", watch);
        return stop;
    }, on);
}
