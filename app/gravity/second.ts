import { gsap, isCalm } from "@/lib/motion";

// The second star in a window (gravity.tsx): it comes in from the side, and then it's the
// visitor's to drag, with a mouse, a finger or the arrow keys.

/** Where it is in the window, in pixels from the top left. */
export type Spot = { x: number; y: number };
const EDGE = 40; // as near the window's sides as it may be left
const KEY_PX = 40;

/** Brings it in, to where it waits: off to the right, or below on a tall screen. */
export function bringIn(cv: HTMLCanvasElement): Spot {
    const [w, h] = [cv.clientWidth, cv.clientHeight];
    const rest = w > h ? { x: w * 0.84, y: h * 0.3 } : { x: w * 0.72, y: h * 0.8 };
    const at = { ...rest };
    if (!isCalm()) gsap.from(at, { x: w + 260, duration: 2.6, delay: 0.7, ease: "power2.out" });
    return at;
}

/** Lets it be dragged by its handle; `onMoved` when it first is. Returns its undo. */
export function takeHold(handle: HTMLElement, at: Spot, onMoved: () => void) {
    let held: { id: number; dx: number; dy: number; x: number; y: number; t: number; vx: number; vy: number } | null = null;
    const within = (x: number, y: number) => ({ x: gsap.utils.clamp(EDGE, window.innerWidth - EDGE, x), y: gsap.utils.clamp(EDGE, window.innerHeight - EDGE, y) });
    const pulse = isCalm() ? null : gsap.fromTo(handle.querySelector("[data-ring]"), { scale: 0.86 }, { scale: 1.06, duration: 1.1, ease: "sine.inOut", yoyo: true, repeat: -1 });
    const down = (e: PointerEvent) => {
        gsap.killTweensOf(at);
        held = { id: e.pointerId, dx: at.x - e.clientX, dy: at.y - e.clientY, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 };
        handle.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        if (held?.id !== e.pointerId) return;
        const dt = Math.max(1, e.timeStamp - held.t);
        Object.assign(held, { vx: (e.clientX - held.x) / dt, vy: (e.clientY - held.y) / dt, x: e.clientX, y: e.clientY, t: e.timeStamp });
        Object.assign(at, within(e.clientX + held.dx, e.clientY + held.dy));
        onMoved();
    };
    const up = (e: PointerEvent) => {
        if (held?.id !== e.pointerId) return;
        // (thrown, it goes on a little)
        const thrown = !isCalm() && e.timeStamp - held.t < 60;
        if (thrown) gsap.to(at, { ...within(at.x + held.vx * 160, at.y + held.vy * 160), duration: 0.9, ease: "power3.out", overwrite: true });
        held = null;
    };
    const key = (e: KeyboardEvent) => {
        const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!by) return;
        e.preventDefault();
        onMoved();
        gsap.to(at, { ...within(at.x + by[0] * KEY_PX, at.y + by[1] * KEY_PX), duration: isCalm() ? 0 : 0.25, overwrite: true });
    };
    const keepIn = () => void Object.assign(at, within(at.x, at.y));
    const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["keydown", key]] as [string, EventListener][];
    heard.forEach(([n, f]) => handle.addEventListener(n, f));
    window.addEventListener("resize", keepIn);
    return () => {
        heard.forEach(([n, f]) => handle.removeEventListener(n, f));
        window.removeEventListener("resize", keepIn);
        gsap.killTweensOf(at);
        pulse?.kill();
    };
}
