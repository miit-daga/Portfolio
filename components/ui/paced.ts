import { onBeat } from "@/lib/calm";

// CSS animations that go on for ever, moved on the page's shared beat (lib/calm.ts).
// Left to itself, each of these has the browser draw the whole window afresh as often
// as the screen allows, 120 times a second on a good one, for something that drifts
// or blinks. Here each is held, and put on by as much time as has passed: the same
// movement, at the same speed, in step with the rest of the page.

// How long each is left between steps, in ms: the nebula crosses two or three pixels
// a second, and is drawn afresh at each of its sizes; the grain and the cursors jump
const STEP: Record<string, number> = { "nebula-drift": 100, "nebula-fade": 100, "film-grain": 45, caret: 90, "holo-flicker": 45, ping: 0, pulse: 60, moveVertical: 0, moveHorizontal: 0, moveInCircle: 0 };
type Held = { it: CSSAnimation; el: Element; last: number; every: number };

/** Out of sight (offscreen-pause.tsx), or in a hero that is (background-gradient-animation.tsx). */
const resting = (el: Element) => el.hasAttribute("data-offscreen") || !!el.parentElement?.hasAttribute("data-paused");

export function paceAnimations() {
    const held = new Map<CSSAnimation, Held>();
    const take = (all: Animation[]) => {
        for (const it of all) {
            if (!("animationName" in it) || !((it as CSSAnimation).animationName in STEP) || held.has(it as CSSAnimation)) continue;
            const el = (it.effect as KeyframeEffect | null)?.target;
            if (!el || it.effect?.getTiming().iterations !== Infinity) continue;
            it.pause();
            held.set(it as CSSAnimation, { it: it as CSSAnimation, el, last: performance.now(), every: STEP[(it as CSSAnimation).animationName] });
        }
    };
    const undo = onBeat((now) => {
        // all read first and written after: a write between two reads has the browser
        // work the styles out again for each one
        const due: [CSSAnimation, number][] = [];
        for (const h of held.values()) {
            // (its element gone, or its animation taken off it)
            if (!h.el.isConnected || h.it.playState === "idle") {
                held.delete(h.it);
                continue;
            }
            if (now - h.last < h.every) continue;
            if (!resting(h.el)) due.push([h.it, Number(h.it.currentTime ?? 0) + Math.max(0, now - h.last)]);
            h.last = now;
        }
        for (const [it, time] of due) it.currentTime = time;
    });
    const begun = (e: AnimationEvent) => e.animationName in STEP && take((e.target as Element).getAnimations());
    document.addEventListener("animationstart", begun);
    take(document.getAnimations());
    return () => {
        document.removeEventListener("animationstart", begun);
        undo();
        held.forEach(({ it }) => it.play());
    };
}
