import { gsap } from "@/lib/motion";

// Letters falling into the black hole (app/not-found-page.tsx): in along a tightening
// spiral, faster and faster, drawn out the way they're going and reddening as their light
// has a harder and harder time getting out.

const FALL_S = 3.4;
const TURNS = 1.35;
const EDGE = 0.085; // where one is lost sight of, as a share of the hole's drawn size
const COOLING = gsap.utils.interpolate(["#ffffff", "#ffffff", "#ffe0b8", "#ff9a4a", "#e0400f", "#4a0a00"]);

export type Hole = { x: number; y: number; unit: number; roll: number };

/** Where a letter that started there is, `p` of the way in. The nearer, the flatter its path lies, as the disc does. */
function along(hole: Hole, from: { r: number; a: number }, p: number) {
    const r = from.r + (hole.unit * EDGE - from.r) * p;
    const a = from.a + TURNS * Math.PI * 2 * p ** 2.4;
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r * (1 - 0.62 * p)];
    const [c, s] = [Math.cos(hole.roll * p), Math.sin(hole.roll * p)];
    return { x: hole.x + x * c - y * s, y: hole.y + x * s + y * c };
}

/** Sends copies of `letters` in, one after another; `onLost` is called as each is gone. They leave a faint trace of themselves. */
export function fallIn(letters: HTMLElement[], layer: HTMLElement, hole: Hole, onLost: () => void) {
    const film = gsap.timeline();
    const edge = layer.getBoundingClientRect();
    letters.forEach((el, i) => {
        const box = el.getBoundingClientRect();
        const start = { x: box.left - edge.left + box.width / 2, y: box.top - edge.top + box.height / 2 };
        const from = { r: Math.hypot(start.x - hole.x, start.y - hole.y), a: Math.atan2(start.y - hole.y, start.x - hole.x) };
        const copy = Object.assign(document.createElement("span"), { textContent: el.textContent });
        Object.assign(copy.style, { position: "absolute", left: "0", top: "0", font: getComputedStyle(el).font, willChange: "transform", visibility: "hidden" });
        layer.append(copy);
        const way = { p: 0 };
        const move = () => {
            const [at, on] = [along(hole, from, way.p), along(hole, from, Math.min(1, way.p + 0.004))];
            const lean = gsap.utils.clamp(0, 1, way.p * 2.5);
            const heading = (Math.atan2(on.y - at.y, on.x - at.x) * 180) / Math.PI;
            const small = 1 - 0.35 * way.p;
            gsap.set(copy, { x: at.x, y: at.y, xPercent: -50, yPercent: -50, rotation: gsap.utils.interpolate(0, heading > 90 ? heading - 360 : heading, lean), scaleX: small * (1 + 4 * way.p ** 3), scaleY: small / (1 + 2.2 * way.p ** 3), color: COOLING(way.p), opacity: gsap.utils.clamp(0, 1, (1 - way.p) * 14) });
        };
        const lost = () => {
            copy.remove();
            onLost();
        };
        film.set(copy, { visibility: "visible" }, i * 0.17)
            .to(el, { opacity: 0.22, duration: 0.5 }, i * 0.17)
            .to(way, { p: 1, duration: FALL_S, ease: "power2.in", onStart: move, onUpdate: move, onComplete: lost }, i * 0.17);
    });
    return film;
}
