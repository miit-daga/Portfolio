import { onBeat } from "@/lib/calm";
import { gsap } from "@/lib/motion";
import type { View } from "@/lib/neighbourhood";
import { FADE_MS, drawNames, settleNames, type Names } from "./names";
import { drawSky, loadIcons, type Sky } from "./orbits";
import { SHARPEN_MS, makeMap } from "./street-map";
import type { Screen } from "./tiles";

// The map and what's over it, kept drawn on two canvases: the streets, which only have to
// be drawn again when they move, and the planets with every name, above them.

const STILL_MS = 90; // without moving, and it has come to rest
const RETRY_MS = 3000;
const WIDE = 1024;

export type Kept = {
    sky: Sky;
    view: View;
    /** on its way somewhere */
    trip: gsap.core.Tween | null;
    hand: boolean;
    /** the planets have changed, though the map hasn't moved */
    news: boolean;
    /** where it's likely to be asked to go next */
    near: (s: Screen) => View[];
};

export const screenOf = (cv: HTMLCanvasElement): Screen => {
    const [w, h] = [cv.clientWidth, cv.clientHeight];
    // (the words have the left of a wide screen)
    return { w, h, cx: window.innerWidth >= WIDE ? w * 0.65 : w / 2, cy: window.innerWidth >= WIDE ? h / 2 : h * 0.6 };
};
export const dots = () => Math.min(window.devicePixelRatio || 1, 2);

/** The canvas as big as it's shown; whether that's news. */
function fit(cv: HTMLCanvasElement, k: number) {
    const [width, height] = [Math.round(cv.clientWidth * k), Math.round(cv.clientHeight * k)];
    if (cv.width === width && cv.height === height) return false;
    Object.assign(cv, { width, height });
    return true;
}

export function keepDrawn(under: HTMLCanvasElement, over: HTMLCanvasElement, kept: Kept) {
    const [a, b] = [under.getContext("2d", { alpha: false }), over.getContext("2d")];
    if (!a || !b) return null;
    const { sky, view } = kept;
    let come = true; // more of the map has
    const map = makeMap(() => (come = true));
    const icons = loadIcons(() => (kept.news = true));
    const family = getComputedStyle(document.body).fontFamily;
    let names: Names | null = null;
    let was = { ...view, z: NaN };
    let [movedAt, livelyTill, askedAt, rested] = [0, 0, 0, false];
    const going = () => !!kept.trip?.isActive() || kept.hand;
    const lit = () => gsap.isTweening(sky) || gsap.isTweening(sky.sun);

    /** At rest: a sharp still of here, the ground on the ways it may go next, and which names there's room for. */
    const rest = (s: Screen, now: number, taken: DOMRect[]) => {
        if (!rested || now - askedAt > RETRY_MS) {
            map.want([view, ...kept.near(s)], { view: { ...view }, screen: s, k: dots() });
            askedAt = now;
        }
        const next = settleNames(b, family, map.ground, { v: view, s, taken });
        // (more names for the same place come up without the others going)
        if (rested && names) next.from = names.from;
        else livelyTill = Math.max(livelyTill, now + FADE_MS + 50);
        names = next;
        rested = true;
    };
    const step = (now: number) => {
        const k = dots();
        const resized = [fit(under, k), fit(over, k)].some(Boolean);
        const moved = was.x !== view.x || was.y !== view.y || was.z !== view.z;
        if (moved || resized) [movedAt, rested] = [now, false];
        if (come) livelyTill = Math.max(livelyTill, now + SHARPEN_MS + 50);
        const settling = !rested && !going() && now - movedAt > STILL_MS;
        const busy = moved || resized || now < livelyTill;
        if (!busy && !settling && !kept.news && !lit()) return;
        const s = screenOf(under);
        if (busy) {
            a.setTransform(k, 0, 0, k, 0, 0);
            map.draw(a, { v: view, s, k }, now);
        }
        b.setTransform(k, 0, 0, k, 0, 0);
        b.clearRect(0, 0, s.w, s.h);
        const taken = drawSky(b, family, sky, icons, { v: view, s });
        if (settling || (rested && (come || kept.news))) rest(s, now, taken);
        if (names) drawNames(b, names, view, s, now);
        was = { ...view };
        [come, kept.news] = [false, false];
    };
    const stop = onBeat(step, () => going() || lit() || performance.now() < livelyTill || performance.now() - movedAt < 200);
    return {
        want: map.want,
        stop() {
            stop();
            map.stop();
        },
    };
}
