import { useEffect, useRef, type RefObject } from "react";

export type Moves = typeof import("./moves");

/** GSAP for the rows, fetched when they're near, and never under reduced motion: until it's here, and without it, they're just there. */
export function useMoves(list: RefObject<HTMLElement | null>) {
    const moves = useRef<Moves | null>(null);
    useEffect(() => {
        const el = list.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let gone = false;
        const undo: (() => void)[] = [];
        const start = (m: Moves) => {
            moves.current = m;
            const waiting = new Map<Element, () => void>();
            const io = new IntersectionObserver((all) => all.forEach((e) => {
                if (!e.isIntersecting) return;
                io.unobserve(e.target);
                waiting.get(e.target)?.();
            }), { rootMargin: "0px 0px -12% 0px", threshold: 0.6 });
            // (only those still out of sight: what's being looked at stays as it is)
            [...el.children].filter((row) => row.getBoundingClientRect().top > window.innerHeight).forEach((row) => {
                const s = m.strike(row as HTMLElement);
                waiting.set(row, s.go);
                undo.push(s.undo);
                io.observe(row);
            });
            undo.push(() => io.disconnect());
        };
        const near = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            near.disconnect();
            import("./moves").then((m) => !gone && start(m)).catch(() => {}); // (they stay as they are)
        }, { rootMargin: "100% 0px" });
        near.observe(el);
        return () => {
            gone = true;
            near.disconnect();
            undo.forEach((f) => f());
        };
    }, [list]);
    return moves;
}
