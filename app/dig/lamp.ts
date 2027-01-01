import { isCalm } from "@/lib/motion";

// The lamp. With a mouse it's a lantern in place of the pointer, its flame where the point
// would be, and it swings as it's moved; on a phone its light goes to where the finger was;
// and until there's either, it looks about by itself.

const LEFT_MS = 4000; // on a phone: this long after the last touch it looks about again
const PLAIN = "a, button:not([data-find]), input, label, ul"; // over these the pointer is a pointer
const [STIFF, DRAG, MOST] = [64, 2.6, 32]; // how it swings: per second², per second, degrees

export function holdLamp(lantern: HTMLElement | null) {
    const light = { x: window.innerWidth * 0.6, y: window.innerHeight * 0.4 };
    const to = { ...light };
    const swing = { angle: 0, speed: 0 };
    let held = -Infinity;
    let was = 0;
    let byHand = false;
    const move = (e: PointerEvent) => {
        const mouse = e.pointerType === "mouse";
        if (mouse && byHand && !isCalm()) swing.speed += (e.clientX - to.x) * 1.8;
        [to.x, to.y, held, byHand] = [e.clientX, e.clientY, performance.now(), mouse];
        if (!lantern?.parentElement) return;
        const shown = mouse && !(e.target instanceof Element && e.target.closest(PLAIN));
        lantern.style.opacity = shown ? "1" : "0";
        lantern.parentElement.style.cursor = mouse ? "none" : "";
        hang();
    };
    const hang = () => {
        if (lantern) lantern.style.transform = `translate(${to.x}px,${to.y}px) rotate(${swing.angle.toFixed(2)}deg)`;
    };
    const gone = () => lantern && (lantern.style.opacity = "0");
    /** With nobody holding it, it looks about. */
    const lookAbout = (t: number) => {
        const [w, h] = [window.innerWidth, window.innerHeight];
        const wide = w >= 1024;
        to.x = w * ((wide ? 0.6 : 0.5) + (wide ? 0.17 : 0.33) * Math.sin(t * 0.55));
        to.y = h * ((wide ? 0.5 : 0.38) + 0.24 * Math.sin(t * 0.83 + 1));
    };
    const settle = (dt: number) => {
        swing.speed -= (swing.angle * STIFF + swing.speed * DRAG) * dt;
        swing.angle = Math.max(-MOST, Math.min(MOST, swing.angle + swing.speed * dt));
        hang();
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", gone);
    return {
        /** Where its light is now. */
        at(now: number) {
            const dt = Math.min(0.05, Math.max(0, (now - was) / 1000));
            was = now;
            if (!byHand && !isCalm() && now - held > LEFT_MS) lookAbout(now / 1000);
            if (byHand) settle(dt);
            const near = 1 - Math.exp(-dt * (byHand ? 22 : 4));
            light.x += (to.x - light.x) * near;
            light.y += (to.y - light.y) * near;
            return light;
        },
        moving: () => performance.now() - held < 700 || Math.abs(swing.speed) > 4 || Math.abs(swing.angle) > 1,
        drop() {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerdown", move);
            document.documentElement.removeEventListener("pointerleave", gone);
        },
    };
}
