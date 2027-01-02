// What's further down the ISRO page (the film, the replays) is built as it always was, but
// its pictures are held back until the globe above has its own, so the globe isn't kept
// waiting by pictures out of sight. Any sign the visitor is on the way there lets them go.

const GLOBE_IN = "isro:globe-in";
let globeIn = false;
const LONGEST = 20_000; // (a globe that never gets its pictures mustn't hold the rest for good)

/** Said by the globe once its pictures are in (or it turns out there'll be no globe). */
export function sayGlobeIn() {
    globeIn = true;
    window.dispatchEvent(new Event(GLOBE_IN));
}

/**
 * `headed` settles at the first of: any scroll (wheel, finger, key, focus moving down), a page
 * already scrolled, `el` in sight without one (a tall window), or the globe being in.
 * `stop` stops waiting.
 */
export function whenHeadedFor(el: Element, margin = "0px") {
    let stop = () => {};
    const headed = new Promise<void>((go) => {
        if (globeIn || window.scrollY > 0) return go();
        const on = () => {
            stop();
            go();
        };
        const io = new IntersectionObserver(([e]) => e.isIntersecting && on(), { rootMargin: margin });
        const timer = window.setTimeout(on, LONGEST);
        stop = () => {
            window.removeEventListener("scroll", on);
            window.removeEventListener(GLOBE_IN, on);
            window.clearTimeout(timer);
            io.disconnect();
        };
        window.addEventListener("scroll", on, { passive: true });
        window.addEventListener(GLOBE_IN, on);
        io.observe(el);
    });
    return { headed, stop: () => stop() };
}
