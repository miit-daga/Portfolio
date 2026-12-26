import { useCallback, useEffect, useRef, useState } from "react";
import { FALL_S, THROUGH, fallenAt, kmAt, placeOf, secondsAt, type Stop } from "@/lib/dig";
import { gsap, isCalm } from "@/lib/motion";

// How far down: by scrolling, which is digging; or by jumping in, and falling the way it
// would really go, sixty times as fast. A hand on the page stops the fall.

const ABOVE = 0.2; // of a stop over the ground, before it's scrolled
const FAST = 60;
const AT_ONCE = "instant" as string as ScrollBehavior; // (missing from the types)

/** Where on the way a share of the whole scroll is. */
const uOf = (share: number, last: number) => {
    const u = Math.max(0, Math.min(1, share)) * last;
    return u - ABOVE * Math.max(0, 1 - u * 5);
};
const room = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

export function useDescent(stops: Stop[]) {
    const last = stops.length - 1;
    const [at] = useState(() => ({ u: -ABOVE }));
    const [falling, setFalling] = useState(false);
    const fall = useRef<gsap.core.Tween | null>(null);
    useEffect(() => {
        const bar = document.querySelector<HTMLElement>("[data-way]");
        const end = () => (bar ? bar.offsetHeight - window.innerHeight : room());
        const scrolled = () => {
            if (fall.current) return;
            const u = uOf(window.scrollY / end(), last);
            gsap.to(at, { u, duration: isCalm() ? 0 : 0.7, ease: "power3.out", overwrite: true });
        };
        scrolled();
        window.addEventListener("scroll", scrolled, { passive: true });
        window.addEventListener("resize", scrolled);
        return () => {
            window.removeEventListener("scroll", scrolled);
            window.removeEventListener("resize", scrolled);
            gsap.killTweensOf(at);
        };
    }, [at, last]);
    const stop = useCallback(() => {
        fall.current?.kill();
        fall.current = null;
        setFalling(false);
    }, []);
    const jump = useCallback(() => {
        const from = kmAt(stops, at.u);
        const clock = { s: from > THROUGH - 1 ? 0 : secondsAt(from) };
        gsap.killTweensOf(at);
        const bar = document.querySelector<HTMLElement>("[data-way]");
        const end = bar ? bar.offsetHeight - window.innerHeight : room();
        const on = () => {
            at.u = placeOf(stops, fallenAt(clock.s));
            // (at once: the site's own smooth scrolling would trail behind)
            window.scrollTo({ top: (at.u / last) * end, behavior: AT_ONCE });
        };
        setFalling(true);
        fall.current = gsap.to(clock, { s: FALL_S, duration: (FALL_S - clock.s) / FAST, ease: "none", onUpdate: on, onComplete: stop });
    }, [at, last, stops, stop]);
    useEffect(() => {
        if (!falling) return;
        const heard = ["wheel", "touchstart", "keydown"] as const;
        heard.forEach((n) => window.addEventListener(n, stop, { passive: true }));
        return () => heard.forEach((n) => window.removeEventListener(n, stop));
    }, [falling, stop]);
    useEffect(() => () => void fall.current?.kill(), []);
    return { at, falling, jump, stop };
}
