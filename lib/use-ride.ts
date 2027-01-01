import { useCallback, useEffect, useRef, useState } from "react";
import { onHand } from "@/lib/hand";
import type { gsap } from "@/lib/motion";

// Being carried along a page that's otherwise scrolled (the falls of app/dig and app/dot,
// the ride of app/up): it goes by itself till a hand stops it.

export const AT_ONCE = "instant" as string as ScrollBehavior; // (missing from the types)

/** How far the page with `data-way` on it can be scrolled. */
export const room = () => Math.max(1, (document.querySelector<HTMLElement>("[data-way]")?.offsetHeight ?? 0) - window.innerHeight);

export function useRide() {
    const ride = useRef<gsap.core.Tween | null>(null);
    const [riding, setRiding] = useState(false);
    const stop = useCallback(() => {
        ride.current?.kill();
        ride.current = null;
        setRiding(false);
    }, []);
    const start = useCallback((tween: () => gsap.core.Tween) => {
        // (one left running could never be stopped)
        ride.current?.kill();
        setRiding(true);
        ride.current = tween();
    }, []);
    useEffect(() => {
        if (!riding) return;
        return onHand(stop);
    }, [riding, stop]);
    useEffect(() => () => void ride.current?.kill(), []);
    return { ride, riding, start, stop };
}
