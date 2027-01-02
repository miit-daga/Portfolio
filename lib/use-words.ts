import { useRef } from "react";
import { gsap, isCalm, riseWords } from "@/lib/motion";

/** How far the words travel, and how long each part takes. */
const RIDE = { off: 28, out: 0.28, from: 34, in: 0.55, after: 0.12, title: 0.15 };

/** Puts one item of a list's words up, and takes the last one's down (app/dig, app/up, app/dot). Its title is marked data-name. */
export function useWords(m = RIDE) {
    const list = useRef<HTMLOListElement>(null);
    const up = useRef(-1);
    const show = (i: number) => {
        const all = list.current?.children;
        if (!all || up.current === i) return;
        const [was, now] = [all[up.current], all[i]];
        const quick = isCalm() ? 0 : 1;
        if (was) gsap.to(was, { autoAlpha: 0, y: -m.off * quick, duration: m.out * quick, ease: "power2.in", overwrite: true });
        if (now) {
            gsap.fromTo(now, { autoAlpha: 0, y: m.from * quick }, { autoAlpha: 1, y: 0, duration: m.in * quick, delay: was ? m.after * quick : 0, ease: "power3.out", overwrite: true });
            const title = now.querySelector("[data-name]");
            if (title && quick) riseWords(title, { each: 0.05, delay: m.title });
        }
        up.current = i;
    };
    return { list, show };
}
