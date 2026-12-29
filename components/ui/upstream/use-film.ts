import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Film } from "./film";
import type { Fit } from "./layout";

type Kit = typeof import("./film");
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);
const [ENOUGH, TOO_LITTLE] = [0.7, 0.35]; // of the film, or of the window if that's smaller: in sight for it to run, and to wait

/** Calls back with how much of the box is in sight: of it, or of the window if that's smaller. */
function watch(el: HTMLElement, height: () => number, on: (part: number) => void) {
    const io = new IntersectionObserver(([e]) => on(e.intersectionRect.height / Math.min(height(), window.innerHeight)), { threshold: STEPS });
    io.observe(el);
    return () => io.disconnect();
}

/** GSAP and the film, fetched when the graph is near; `ready` says whether it's still out of sight then. */
function useKit(card: RefObject<HTMLElement | null>, ready: (outOfSight: boolean) => void) {
    const [kit, setKit] = useState<Kit>();
    const told = useRef(ready);
    useEffect(() => {
        const el = card.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let gone = false;
        const io = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            import("./film").then((k) => {
                if (gone) return;
                setKit(k);
                told.current(el.getBoundingClientRect().top > window.innerHeight * 0.9);
            }).catch(() => {}); // (it stays as it is, whole)
        }, { rootMargin: "120% 0px" });
        io.observe(el);
        return () => {
            gone = true;
            io.disconnect();
        };
    }, [card]);
    return kit;
}

/** The film over the graph: it runs while it's in sight, and waits while it isn't or it's been paused. */
export function useFilm(card: RefObject<HTMLElement | null>, fit: Fit, height: () => number, onEnd: (story: number) => void) {
    const [on, setOn] = useState(false);
    const [playing, setPlaying] = useState(true); // as far as the visitor is concerned
    const film = useRef<Film | null>(null);
    const seen = useRef(false);
    const latest = useRef({ playing, height, onEnd });
    latest.current = { playing, height, onEnd };
    const kit = useKit(card, setOn);
    const run = useCallback(() => (seen.current && latest.current.playing ? film.current?.play() : film.current?.pause()), []);
    const finish = useCallback((story: number) => {
        setOn(false);
        latest.current.onEnd(story);
    }, []);

    useLayoutEffect(() => {
        const el = card.current;
        if (!on || !kit || !el) return;
        const made = kit.makeFilm(el, fit, () => finish(0));
        film.current = made;
        const unwatch = watch(el, () => latest.current.height(), (part) => {
            seen.current = part >= (seen.current ? TOO_LITTLE : ENOUGH);
            run();
        });
        return () => {
            unwatch();
            film.current = null;
            seen.current = false;
            made.end();
        };
    }, [on, kit, fit, card, run, finish]);
    useEffect(() => void run(), [playing, run]);

    return {
        on, playing, decode: kit?.decode,
        /** From the start; undefined where it can't be shown. */
        start: kit && (() => {
            setPlaying(true);
            setOn(true);
        }),
        toggle: () => setPlaying(!playing),
        jump: (story: number) => {
            setPlaying(true);
            film.current?.go(story);
        },
        skip: () => finish(film.current?.now() ?? 0),
    };
}
