// When to start what's further down the ISRO page (the film, the replays): at the first
// sign the visitor is on the way there, or once the globe above has its pictures and the
// page is idle, whichever comes first. So the globe isn't kept waiting by pictures out of
// sight, and a visitor who stays a few seconds finds them ready.

const GLOBE_IN = "isro:globe-in";
let globeIn = false;

/** Said by the globe once its pictures are in (or it turns out there'll be no globe). */
export function sayGlobeIn() {
    globeIn = true;
    window.dispatchEvent(new Event(GLOBE_IN));
}

/**
 * Calls `go`, once: on any scroll (wheel, finger, key, focus moving down), at once for a page
 * already scrolled, when `el` is in sight without one (a tall window), or `pause` ms after the
 * globe is in, when there's a quiet moment. Returns how to stop waiting.
 */
export function whenHeadedFor(el: Element, go: () => void, { margin = "0px", pause = 0 } = {}) {
    let io: IntersectionObserver | null = null;
    let [timer, idle] = [0, 0];
    const stop = () => {
        window.removeEventListener("scroll", on);
        window.removeEventListener(GLOBE_IN, later);
        window.clearTimeout(timer);
        window.cancelIdleCallback?.(idle);
        io?.disconnect();
    };
    const on = () => {
        stop();
        go();
    };
    const later = () => {
        timer = window.setTimeout(() => {
            // (Safari has no way to ask for a quiet moment: the pause will have to do)
            if (!window.requestIdleCallback) return on();
            idle = window.requestIdleCallback(on, { timeout: 2000 });
        }, pause);
    };
    if (window.scrollY > 0) {
        go();
        return stop;
    }
    window.addEventListener("scroll", on, { passive: true });
    if (globeIn) later();
    else window.addEventListener(GLOBE_IN, later, { once: true });
    io = new IntersectionObserver(([e]) => e.isIntersecting && on(), { rootMargin: margin });
    io.observe(el);
    return stop;
}
