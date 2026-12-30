import { gsap } from "gsap";

// How the rows of Merged upstream move (merged-upstream.tsx): the old result is struck out as
// with a pen, and the new one comes in after it; and a row opens and closes. All flat, not 3D,
// so that nothing gets a layer of its own on the graphics chip.

const FLAT = { force3D: false } as const;
// (four different sides: the browser shortens those that are alike, and then GSAP can't go from one to the other)
const drawn = (part: number) => `inset(-1px ${100 - part * 100}% -2px -3px)`;

/** A row waiting its turn: the old result as it was believed, the new one not there yet. Returns what sets it off, and what undoes it. */
export function strike(row: HTMLElement) {
    const tl = gsap.timeline({ paused: true, defaults: FLAT });
    const ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-says]").forEach((says, i) => {
            const [wrong, stroke, right] = ["[data-wrong]", "[data-stroke]", "[data-right]"].map((q) => says.querySelector(q));
            const at = 0.35 + i * 0.55;
            tl.from(says, { opacity: 0, y: 12, duration: 0.5, ease: "power3.out" }, i * 0.18);
            tl.fromTo(stroke, { clipPath: drawn(0) }, { clipPath: drawn(1), duration: 0.38, ease: "power2.inOut" }, at + 0.3);
            tl.from(wrong, { color: "#f5f5f5", duration: 0.3 }, at + 0.45);
            tl.from(right, { opacity: 0, x: -10, duration: 0.45, ease: "back.out(1.8)" }, at + 0.62);
        });
        tl.from("[data-name]", { opacity: 0, x: -12, duration: 0.45, ease: "power3.out" }, 0);
        tl.progress(0.0001).pause();
    }, row);
    return { go: () => void tl.play(), undo: () => ctx.revert() };
}

/** Opens the lines under a row, one after another. */
export function unfold(box: HTMLElement) {
    gsap.killTweensOf(box);
    gsap.fromTo(box, { height: 0 }, { height: "auto", duration: 0.45, ease: "power3.out" });
    gsap.from(box.querySelectorAll("[data-line]"), { ...FLAT, opacity: 0, x: -14, duration: 0.35, ease: "power2.out", stagger: 0.04, delay: 0.08 });
}
export function fold(box: HTMLElement, done: () => void) {
    gsap.killTweensOf(box);
    gsap.to(box, { height: 0, duration: 0.3, ease: "power2.inOut", onComplete: done });
}
