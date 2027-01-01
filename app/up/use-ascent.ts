import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { onHand } from "@/lib/hand";
import { gsap, isCalm } from "@/lib/motion";

// How far up: by scrolling up, which is why the page begins at its foot; or by lifting
// off, and being taken. A hand on the page stops that.

const RIDE_S = 58; // from the ground to the Moon
const AT_ONCE = "instant" as string as ScrollBehavior; // (missing from the types)

const room = () => Math.max(1, (document.querySelector<HTMLElement>("[data-way]")?.offsetHeight ?? 0) - window.innerHeight);

/** `last`: how many steps there are; `onWrongWay`: someone at the foot is scrolling down. */
export function useAscent(last: number, onWrongWay: () => void) {
    const [at] = useState(() => ({ u: 0 }));
    const [rising, setRising] = useState(false);
    const ride = useRef<gsap.core.Tween | null>(null);
    const wrong = useRef(onWrongWay);
    wrong.current = onWrongWay;
    const held = useRef(0); // how far up the page it was last scrolled, 0 to 1
    useLayoutEffect(() => {
        const was = history.scrollRestoration;
        history.scrollRestoration = "manual";
        // (pulling down is how a phone goes up here, and mustn't load the page again)
        document.documentElement.style.overscrollBehaviorY = "none";
        window.scrollTo({ top: room(), behavior: AT_ONCE });
        return () => {
            history.scrollRestoration = was;
            document.documentElement.style.overscrollBehaviorY = "";
        };
    }, []);
    useEffect(() => {
        const page = document.querySelector<HTMLElement>("[data-way]");
        let tall = page?.offsetHeight;
        const scrolled = () => {
            held.current = Math.max(0, Math.min(1, 1 - window.scrollY / room()));
            if (ride.current) return;
            const u = held.current * last;
            gsap.to(at, { u, duration: isCalm() ? 0 : 0.7, ease: "power3.out", overwrite: true });
        };
        // (the page's length goes by the window's height: when that changes, stay as high up)
        const resized = () => {
            if (page?.offsetHeight === tall) return scrolled();
            tall = page?.offsetHeight;
            if (!ride.current) window.scrollTo({ top: (1 - held.current) * room(), behavior: AT_ONCE });
        };
        const wheel = (e: WheelEvent) => e.deltaY > 0 && window.scrollY >= room() - 2 && wrong.current();
        window.addEventListener("scroll", scrolled, { passive: true });
        window.addEventListener("resize", resized);
        window.addEventListener("wheel", wheel, { passive: true });
        return () => {
            window.removeEventListener("scroll", scrolled);
            window.removeEventListener("resize", resized);
            window.removeEventListener("wheel", wheel);
            gsap.killTweensOf(at);
        };
    }, [at, last]);
    const stop = useCallback(() => {
        ride.current?.kill();
        ride.current = null;
        setRising(false);
    }, []);
    const go = useCallback((to: number, seconds: number) => {
        gsap.killTweensOf(at);
        ride.current?.kill();
        const on = () => window.scrollTo({ top: (1 - at.u / last) * room(), behavior: AT_ONCE });
        setRising(true);
        ride.current = gsap.to(at, { u: to, duration: isCalm() ? 0 : seconds, ease: "sine.inOut", onUpdate: on, onComplete: () => { on(); stop(); } });
    }, [at, last, stop]);
    useEffect(() => {
        if (!rising) return;
        return onHand(stop);
    }, [rising, stop]);
    useEffect(() => () => void ride.current?.kill(), []);
    return { at, rising, stop, lift: () => go(last, (RIDE_S * (last - at.u)) / last), land: () => go(0, 9) };
}
