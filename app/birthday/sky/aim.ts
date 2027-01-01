import { gsap, isCalm } from "@/lib/motion";
import { levelAt, shortWay } from "@/lib/telescope";

// Where the view of the sky points (use-sky.ts): wherever it's been dragged or sent.

const LOWEST = -80;
const HIGHEST = 88;
export type Aim = ReturnType<typeof makeAim>;

export function makeAim() {
    const cam = { az: 180, alt: 25 };
    let dragging = false;
    return {
        cam,
        view: () => levelAt(cam.az, cam.alt),
        lively: () => dragging || gsap.isTweening(cam),
        drag(across: number, down: number) {
            dragging = true;
            gsap.killTweensOf(cam);
            cam.az -= across / Math.max(0.25, Math.cos((cam.alt * Math.PI) / 180));
            cam.alt = gsap.utils.clamp(LOWEST, HIGHEST, cam.alt + down);
        },
        /** Let go, still moving at so many degrees a second. */
        drop(across: number, down: number) {
            dragging = false;
            if (isCalm()) return;
            gsap.to(cam, { az: cam.az - across * 0.35, alt: gsap.utils.clamp(LOWEST, HIGHEST, cam.alt + down * 0.35), duration: 1.2, ease: "power3.out", overwrite: true });
        },
        goTo(az: number, alt: number) {
            const far = Math.abs(shortWay(cam.az, az)) + Math.abs(alt - cam.alt);
            gsap.to(cam, { az: cam.az + shortWay(cam.az, az), alt: gsap.utils.clamp(LOWEST, HIGHEST, alt), duration: isCalm() ? 0 : 0.9 + far / 90, ease: "power2.inOut", overwrite: true });
        },
        stop() {
            gsap.killTweensOf(cam);
        },
    };
}

/** Dragging and the arrow keys, on what shows the sky. Returns its undo. */
export function takeHold(el: HTMLElement, aim: Aim, degrees: () => number) {
    let last: { id: number; x: number; y: number; t: number; vx: number; vy: number } | null = null;
    const down = (e: PointerEvent) => {
        last = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 };
        el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        if (last?.id !== e.pointerId) return;
        const k = degrees() / el.clientHeight;
        const [dx, dy, dt] = [(e.clientX - last.x) * k, (e.clientY - last.y) * k, Math.max(1, e.timeStamp - last.t) / 1000];
        aim.drag(dx, dy);
        last = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: dx / dt, vy: dy / dt };
    };
    const up = (e: PointerEvent) => {
        if (last?.id !== e.pointerId) return;
        const still = e.timeStamp - last.t > 80;
        aim.drop(still ? 0 : last.vx, still ? 0 : last.vy);
        last = null;
    };
    const key = (e: KeyboardEvent) => {
        const by = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
        if (!by) return;
        e.preventDefault();
        aim.goTo(aim.cam.az + by[0], aim.cam.alt + by[1]);
    };
    const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["keydown", key]] as [string, EventListener][];
    heard.forEach(([n, f]) => el.addEventListener(n, f));
    return () => heard.forEach(([n, f]) => el.removeEventListener(n, f));
}

