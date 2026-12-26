import { gsap, isCalm } from "@/lib/motion";

// The lamp: it follows the pointer, or a finger, a little behind, as a thing with some
// weight does; and until there's one, it looks about by itself.

const LEFT_MS = 4000; // on a phone: this long after the last touch it looks about again

export function holdLamp() {
    const at = { x: window.innerWidth * 0.6, y: window.innerHeight * 0.4 };
    const [toX, toY] = (["x", "y"] as const).map((k) => gsap.quickTo(at, k, { duration: 0.45, ease: "power3.out" }));
    let held = -Infinity;
    let byHand = false;
    const move = (e: PointerEvent) => {
        toX(e.clientX);
        toY(e.clientY);
        [held, byHand] = [performance.now(), e.pointerType === "mouse"];
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    return {
        at(now: number) {
            if (!byHand && !isCalm() && now - held > LEFT_MS) {
                const [w, h, t] = [window.innerWidth, window.innerHeight, now / 1000];
                const wide = w >= 1024;
                toX(w * ((wide ? 0.6 : 0.5) + (wide ? 0.17 : 0.33) * Math.sin(t * 0.55)));
                toY(h * ((wide ? 0.5 : 0.38) + 0.24 * Math.sin(t * 0.83 + 1)));
            }
            return at;
        },
        moving: () => performance.now() - held < 700,
        drop() {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerdown", move);
            gsap.killTweensOf(at);
        },
    };
}
