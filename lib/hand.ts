// A hand on the page stops whatever is carrying it along (the falls of app/dig and app/dot,
// the ride of app/up). The button that says "Stop here" is marked data-stops and left to its
// own click: stopped by the touch before it, it would already say "Carry on" when the click came.

const HEARD = ["wheel", "touchstart", "keydown"] as const;

function pressesStop(e: Event) {
    if (!(e.target instanceof Element) || !e.target.closest("[data-stops]")) return false;
    return e.type === "touchstart" || (e instanceof KeyboardEvent && (e.key === "Enter" || e.key === " "));
}

/** Calls `stop` at the first scroll, touch or key; gives back how to stop listening. */
export function onHand(stop: () => void) {
    const heard = (e: Event) => void (pressesStop(e) || stop());
    HEARD.forEach((n) => window.addEventListener(n, heard, { passive: true }));
    return () => HEARD.forEach((n) => window.removeEventListener(n, heard));
}
