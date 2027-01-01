import { useCallback, useEffect, useState } from "react";
import { FALL_S, THROUGH, fallenAt, kmAt, placeOf, secondsAt, type Stop } from "@/lib/dig";
import { gsap, isCalm } from "@/lib/motion";
import { AT_ONCE, room, useRide } from "@/lib/use-ride";

// How far down: by scrolling, which is digging; or by jumping in, and falling the way it
// would really go, sixty times as fast. A hand on the page stops the fall.

const ABOVE = 0.2; // of a stop over the ground, before it's scrolled
const FAST = 60;

/** Where on the way a share of the whole scroll is. */
const uOf = (share: number, last: number) => {
    const u = Math.max(0, Math.min(1, share)) * last;
    return u - ABOVE * Math.max(0, 1 - u * 5);
};

export function useDescent(stops: Stop[]) {
    const last = stops.length - 1;
    const [at] = useState(() => ({ u: -ABOVE }));
    const { ride: fall, riding: falling, start, stop } = useRide();
    useEffect(() => {
        const scrolled = () => {
            if (fall.current) return;
            const u = uOf(window.scrollY / room(), last);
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
    }, [at, last, fall]);
    const jump = useCallback(() => {
        const from = kmAt(stops, at.u);
        const clock = { s: from > THROUGH - 1 ? 0 : secondsAt(from) };
        gsap.killTweensOf(at);
        const end = room();
        const on = () => {
            at.u = placeOf(stops, fallenAt(clock.s));
            // (at once: the site's own smooth scrolling would trail behind)
            window.scrollTo({ top: (at.u / last) * end, behavior: AT_ONCE });
        };
        start(() => gsap.to(clock, { s: FALL_S, duration: (FALL_S - clock.s) / FAST, ease: "none", onUpdate: on, onComplete: stop }));
    }, [at, last, stops, start, stop]);
    return { at, falling, jump, stop };
}
