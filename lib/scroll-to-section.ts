import { warpForJump } from "@/components/ui/warp-overlay";

const topOf = (el: Element) => Math.max(0, el.getBoundingClientRect().top + window.scrollY - 16);

// In-page jumps: scroll the WINDOW to the element's absolute position. Using
// window.scrollTo (not scrollIntoView) avoids scrolling the overflow-hidden
// wrapper, which the reveal transforms turn into a nested scroll container and
// which made the page "stick" at the Projects grid.
//
// Fixed-duration eased scroll that re-reads the target's LIVE position each
// frame, so it's a visible smooth glide that still follows any layout shift
// (sections revealing below) without the settle-then-jump of a fixed target.
// Pass "#" (or "#hero") to glide back to the top of the page.
// `landed` is called once it is there, not if the visitor took over.
export function scrollToSection(link: string, landed?: () => void) {
    const id = link.replace(/^#/, "");
    const el = id ? document.getElementById(id) : null;
    if (id && !el) return;

    // (looked up each time: while the page is still being built, the element can be swapped for a new one)
    const getTop = () => (id ? topOf(document.getElementById(id) ?? el!) : 0);

    // Hyperspace streak only when skipping several sections (and none with reduced motion)
    if (!isCalm()) warpForJump(link, 850);
    glideWindow(getTop, landed);
}

const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const A_PUSH = 60; // px of wheel that mean it

let gliding = 0;
/** Whether the page is on its way somewhere: the wheel's own glide (smooth-scroll.tsx) then leaves it alone. */
export const isGliding = () => gliding > 0;

/** Glides the window to where `getTop` says, asked at every frame. */
export function glideWindow(getTop: () => number, landed?: () => void) {
    // Reduced motion: just go there
    if (isCalm()) {
        window.scrollTo({ top: getTop(), behavior: "instant" as ScrollBehavior });
        landed?.();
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
    gliding++;
    const stopListening = () => {
        gliding--;
        window.removeEventListener("wheel", onWheel);
        window.removeEventListener("touchstart", cancel);
        window.removeEventListener("keydown", onKey);
    };
    function cancel() {
        cancelled = true;
        document.body.style.pointerEvents = "";
        stopListening();
    }
    // (not for a touch of the trackpad, or what's left of an earlier swipe, which only gets
    // weaker: either used to strand the page half way)
    let [pushed, before] = [0, Infinity];
    function onWheel(e: WheelEvent) {
        const by = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1);
        if (by >= before) pushed += by;
        before = by;
        if (pushed > A_PUSH) cancel();
    }
    function onKey(e: KeyboardEvent) {
        if (SCROLL_KEYS.has(e.key)) cancel();
    }
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", cancel, { passive: true });
    window.addEventListener("keydown", onKey);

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
            landed?.();
        }
    };
    requestAnimationFrame(step);
}

const TAKES_OVER = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

// Arriving on a link to a section (/#contact). On a slow connection a section above
// it (Projects is its own chunk) can turn up after the glide, and push it thousands
// of pixels down: so the page stays with it for a while as it grows, until the
// visitor does anything. Returns its undo.
export function arriveAtSection(id: string) {
    let over = false;
    let ro: ResizeObserver | null = null;
    let timer = 0;
    const end = () => {
        over = true;
        ro?.disconnect();
        window.clearTimeout(timer);
        TAKES_OVER.forEach((t) => window.removeEventListener(t, end, true));
    };
    TAKES_OVER.forEach((t) => window.addEventListener(t, end, { capture: true, passive: true }));
    scrollToSection(`#${id}`, () => {
        if (over) return;
        let height = document.body.scrollHeight;
        ro = new ResizeObserver(() => {
            const el = document.getElementById(id);
            if (!el || document.body.scrollHeight === height) return;
            height = document.body.scrollHeight;
            window.scrollTo({ top: topOf(el), behavior: "instant" as ScrollBehavior });
        });
        ro.observe(document.body);
        timer = window.setTimeout(end, 20_000);
    });
    return end;
}
