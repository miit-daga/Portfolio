import { useLayoutEffect, useRef, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

// How the experiments move (app/lightspeed, star, record, future and the rest): GSAP, tidied
// away with whatever it moved, and not at all for someone who has asked for less motion.
// What makes an entrance is marked data-enter, and hidden till then by app/experiments.css.

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);
gsap.config({ nullTargetWarn: false }); // (a page without a title, or with nothing in its list, is fine)
export { gsap, SplitText };

export const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs `make` on what's in `box`, once and again whenever `on` changes; all of it is undone in between. */
export function useMotion(box: RefObject<HTMLElement | null>, make: (el: HTMLElement) => void, on: string | number | boolean = "") {
    const latest = useRef(make);
    latest.current = make;
    useLayoutEffect(() => {
        const el = box.current;
        if (!el || isCalm()) return;
        const all = gsap.context(() => latest.current(el), el);
        return () => all.revert();
    }, [box, on]);
}

/** Words rising into place, one after another. */
export function riseWords(el: gsap.DOMTarget, { delay = 0, each = 0.018 } = {}) {
    const split = SplitText.create(el, { type: "words", aria: "none" });
    // (put back as it was afterwards, so it wraps and can be selected as any text can)
    return gsap.from(split.words, { yPercent: 55, opacity: 0, duration: 0.6, ease: "power3.out", stagger: each, delay, onComplete: () => split.revert() });
}

/** A page's entrance: its title word by word, then the rest of what's marked, one after another. */
export function useEntrance(box: RefObject<HTMLElement | null>, on: string | number | boolean = "") {
    useMotion(box, (el) => {
        const [title, rest] = ['[data-enter="title"]', '[data-enter="true"]'].map((s) => el.querySelectorAll<HTMLElement>(s));
        gsap.set(title, { autoAlpha: 1 });
        riseWords(title, { each: 0.08 });
        gsap.fromTo(rest, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.1, delay: 0.25 });
    }, on);
}

/** What comes up as it's scrolled to, one after another. */
export function useScrollIn(box: RefObject<HTMLElement | null>, items: string, on: string | number | boolean = "") {
    useMotion(box, (el) => {
        if (el.querySelector(items)) gsap.from(items, { y: 26, opacity: 0, duration: 0.6, ease: "power2.out", stagger: 0.07, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
    }, on);
}
