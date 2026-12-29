import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

type Kit = typeof import("./acts");
const ENOUGH = 0.45; // of the stage in sight, for the first to begin

/** GSAP, fetched when the section is near; never under reduced motion. */
function useKit(box: RefObject<HTMLElement | null>) {
    const [kit, setKit] = useState<Kit>();
    useEffect(() => {
        const el = box.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const io = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            import("./acts").then(setKit).catch(() => {}); // (it's all there without)
        }, { rootMargin: "120% 0px" });
        io.observe(el);
        return () => io.disconnect();
    }, [box]);
    return kit;
}

/** Plays the scene that's on, from its beginning, whenever it changes: the first one once it's in sight. */
export function useActs(box: RefObject<HTMLElement | null>, project: string, merged: boolean) {
    const kit = useKit(box);
    const begun = useRef(false);
    useLayoutEffect(() => {
        const el = box.current;
        if (!kit || !el) return;
        // (come too late for the first, with it already being looked at, it's left as it is)
        const late = !begun.current && el.getBoundingClientRect().top < window.innerHeight * (1 - ENOUGH / 2);
        if (late) return void (begun.current = true);
        let io: IntersectionObserver | undefined;
        const ctx = kit.inContext(() => {
            const tl = kit.makeAct(el, project, merged);
            if (begun.current) return void tl.play();
            tl.progress(0.0001).pause();
            io = new IntersectionObserver(([e]) => {
                if (!e.isIntersecting) return;
                io?.disconnect();
                begun.current = true;
                tl.play(0);
            }, { threshold: ENOUGH });
            io.observe(el);
        }, el);
        return () => {
            io?.disconnect();
            ctx.revert();
        };
    }, [box, kit, project, merged]);
}
