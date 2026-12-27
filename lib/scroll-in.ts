import type { RefObject } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gsap, useMotion } from "@/lib/motion";

// What waits for the scroll, apart from the rest of the moving (lib/motion.ts): once it's
// registered, GSAP's ScrollTrigger asks the browser for every frame, for as long as the
// page is open, so only a page that needs it should have it.

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

/** What comes up as it's scrolled to, one after another. */
export function useScrollIn(box: RefObject<HTMLElement | null>, items: string, on: string | number | boolean = "") {
    useMotion(box, (el) => {
        if (el.querySelector(items)) gsap.from(items, { y: 26, opacity: 0, duration: 0.6, ease: "power2.out", stagger: 0.07, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
    }, on);
}
