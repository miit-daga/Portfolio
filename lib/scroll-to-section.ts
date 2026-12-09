import { warpForJump } from "@/components/ui/warp-overlay";

// In-page jumps: scroll the WINDOW to the element's absolute position. Using
// window.scrollTo (not scrollIntoView) avoids scrolling the overflow-hidden
// wrapper, which the reveal transforms turn into a nested scroll container and
// which made the page "stick" at the Projects grid.
//
// Fixed-duration eased scroll that re-reads the target's LIVE position each
// frame, so it's a visible smooth glide that still follows any layout shift
// (sections revealing below) without the settle-then-jump of a fixed target.
// Pass "#" (or "#hero") to glide back to the top of the page.
export function scrollToSection(link: string) {
    const id = link.replace(/^#/, "");
    const el = id ? document.getElementById(id) : null;
    if (id && !el) return;

    const getTop = () => (el ? Math.max(0, el.getBoundingClientRect().top + window.scrollY - 16) : 0);

    // Reduced motion: no glide and no warp, just go there
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        window.scrollTo({ top: getTop(), behavior: "instant" as ScrollBehavior });
        return;
    }

    // Disable pointer events so content sliding under the cursor can't trigger
    // hover-driven layout shifts (e.g. project cards expanding) mid-scroll.
    document.body.style.pointerEvents = "none";

    const startY = window.scrollY;
    const duration = 750;

    // Scrolling by hand (wheel, touch, scroll keys) takes over from the glide
    let cancelled = false;
    const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
    const stopListening = () => {
        window.removeEventListener("wheel", cancel);
        window.removeEventListener("touchstart", cancel);
        window.removeEventListener("keydown", onKey);
    };
    function cancel() {
        cancelled = true;
        document.body.style.pointerEvents = "";
        stopListening();
    }
    function onKey(e: KeyboardEvent) {
        if (SCROLL_KEYS.has(e.key)) cancel();
    }
    window.addEventListener("wheel", cancel, { passive: true });
    window.addEventListener("touchstart", cancel, { passive: true });
    window.addEventListener("keydown", onKey);

    // Hyperspace streak only when skipping several sections
    warpForJump(link, 850);
    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    let startTime: number | null = null;

    const step = (now: number) => {
        if (cancelled) return;
        if (startTime === null) startTime = now;
        const t = Math.min(1, (now - startTime) / duration);
        const y = startY + (getTop() - startY) * easeInOut(t);
        window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
        if (t < 1) {
            requestAnimationFrame(step);
        } else {
            window.scrollTo({ top: getTop(), behavior: "instant" as ScrollBehavior });
            document.body.style.pointerEvents = "";
            stopListening();
        }
    };
    requestAnimationFrame(step);
}
