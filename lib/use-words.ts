import { useRef } from "react";
import { gsap, isCalm, riseWords } from "@/lib/motion";

/** Puts one item of a list's words up, and takes the last one's down (app/dig, app/up). Its title is marked data-name. */
export function useWords() {
    const list = useRef<HTMLOListElement>(null);
    const up = useRef(-1);
    const show = (i: number) => {
        const all = list.current?.children;
        if (!all || up.current === i) return;
        const [was, now] = [all[up.current], all[i]];
        const quick = isCalm() ? 0 : 1;
        if (was) gsap.to(was, { autoAlpha: 0, y: -28 * quick, duration: 0.28 * quick, ease: "power2.in", overwrite: true });
        if (now) {
            gsap.fromTo(now, { autoAlpha: 0, y: 34 * quick }, { autoAlpha: 1, y: 0, duration: 0.55 * quick, delay: was ? 0.12 * quick : 0, ease: "power3.out", overwrite: true });
            const title = now.querySelector("[data-name]");
            if (title && quick) riseWords(title, { each: 0.05, delay: 0.15 });
        }
        up.current = i;
    };
    return { list, show };
}
