import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, isCalm } from "@/lib/motion";

// How far in: by scrolling; or let go, falling in by itself till a hand stops it.

const PULL = 7.5; // how hard it's drawn to where it's been scrolled
const EACH_S = 4.6; // from one thing to the next, falling
const AT_ONCE = "instant" as string as ScrollBehavior; // (missing from the types)

const endOf = () => {
    const way = document.querySelector<HTMLElement>("[data-way]");
    return Math.max(1, (way?.offsetHeight ?? 0) - window.innerHeight);
};

export function useDive(last: number) {
    const [at] = useState(() => ({ u: 0 }));
    const [falling, setFalling] = useState(false);
    const fall = useRef<gsap.core.Tween | null>(null);
    const moving = useRef(false);
    useEffect(() => {
        // it follows the scroll as a thing with some weight does: never at once, and never in jerks,
        // however the wheel turns
        const goal = { u: 0, speed: 0 };
        const scrolled = () => (goal.u = Math.max(0, Math.min(1, window.scrollY / endOf())) * last);
        let was = gsap.ticker.time;
        const follow = (now: number) => {
            const dt = Math.min(0.05, now - was);
            was = now;
            if (fall.current) return void (goal.speed = 0);
            if (isCalm()) return void (at.u = goal.u);
            const off = at.u - goal.u;
            if (Math.abs(off) < 1e-5 && Math.abs(goal.speed) < 1e-4) return void (moving.current = false);
            moving.current = true;
            // (a spring with just enough drag not to swing: worked out exactly, so it's the same at any frame rate)
            const [push, left] = [goal.speed + PULL * off, Math.exp(-PULL * dt)];
            at.u = goal.u + (off + push * dt) * left;
            goal.speed = (goal.speed - PULL * push * dt) * left;
        };
        scrolled();
        at.u = goal.u;
        gsap.ticker.add(follow);
        window.addEventListener("scroll", scrolled, { passive: true });
        return () => {
            window.removeEventListener("scroll", scrolled);
            gsap.ticker.remove(follow);
        };
    }, [at, last]);
    const stop = useCallback(() => {
        fall.current?.kill();
        fall.current = null;
        setFalling(false);
    }, []);
    const go = useCallback(() => {
        if (at.u > last - 0.05) at.u = 0;
        // (a pause at each, to look)
        const film = { t: at.u };
        const on = () => {
            const i = Math.floor(film.t);
            const k = Math.min(1, Math.max(0, (film.t - i - 0.42) / 0.58));
            at.u = Math.min(last, i + k * k * (3 - 2 * k));
            window.scrollTo({ top: (at.u / last) * endOf(), behavior: AT_ONCE });
        };
        setFalling(true);
        fall.current = gsap.to(film, { t: last, duration: (last - at.u) * EACH_S, ease: "none", onUpdate: on, onComplete: stop });
    }, [at, last, stop]);
    useEffect(() => {
        if (!falling) return;
        const heard = ["wheel", "touchstart", "keydown"] as const;
        heard.forEach((n) => window.addEventListener(n, stop, { passive: true }));
        return () => heard.forEach((n) => window.removeEventListener(n, stop));
    }, [falling, stop]);
    useEffect(() => () => void fall.current?.kill(), []);
    return { at, moving, falling, go, stop };
}
