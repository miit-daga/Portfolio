import { TILE, offMap, type LatLon, type View } from "@/lib/neighbourhood";
import type { Screen } from "./tiles";

// The visitor's own hand on the map: dragging it about, looking closer with a wheel or two
// fingers, or pressing a spot to put the Sun there.

const CLOSEST = 20.7;
const FARTHEST = 1.2;
export const inReach = (z: number) => Math.max(FARTHEST, Math.min(CLOSEST, z));

type Spot = { x: number; y: number };
type On = { view: View; screen: () => Screen; /** it has been taken hold of (true), or let go */ onHold: (held: boolean) => void; onPlace: (p: LatLon) => void };

/** What's under a spot of the screen, and looking closer at it (it stays where it was). */
function lens({ view, screen }: On) {
    const under = (p: Spot) => {
        const [s, k] = [screen(), TILE * 2 ** view.z];
        return { x: view.x + (p.x - s.cx) / k, y: view.y + (p.y - s.cy) / k };
    };
    const closer = (by: number, p: Spot) => {
        const was = under(p);
        view.z = inReach(view.z + by);
        const now = under(p);
        Object.assign(view, { x: view.x + was.x - now.x, y: view.y + was.y - now.y });
    };
    return { under, closer };
}

/** Returns its undo. */
export function takeHold(cv: HTMLCanvasElement, on: On) {
    const { view, onHold } = on;
    const { under, closer } = lens(on);
    const fingers = new Map<number, Spot>();
    let [moved, apart] = [0, 0];
    const at = (e: PointerEvent | WheelEvent) => {
        const b = cv.getBoundingClientRect();
        return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const down = (e: PointerEvent) => {
        if (e.button !== 0) return; // (the other buttons do nothing to the map)
        if (!fingers.size) moved = 0;
        fingers.set(e.pointerId, at(e));
        onHold(true);
        cv.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        const was = fingers.get(e.pointerId);
        if (!was) return;
        const p = at(e);
        fingers.set(e.pointerId, p);
        moved += Math.hypot(p.x - was.x, p.y - was.y);
        const [a, b] = [...fingers.values()];
        if (b) {
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (apart) closer(Math.log2(d / apart), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
            apart = d;
            return;
        }
        const k = TILE * 2 ** view.z;
        Object.assign(view, { x: view.x - (p.x - was.x) / k, y: view.y - (p.y - was.y) / k });
    };
    const up = (e: PointerEvent) => {
        const alone = fingers.size === 1;
        fingers.delete(e.pointerId);
        apart = 0;
        onHold(fingers.size > 0);
        if (alone && moved < 6 && e.type === "pointerup") on.onPlace(offMap(under(at(e))));
    };
    const wheel = (e: WheelEvent) => {
        e.preventDefault();
        onHold(fingers.size > 0);
        closer(-Math.max(-0.5, Math.min(0.5, e.deltaY / 260)), at(e));
    };
    const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up]] as [string, EventListener][];
    heard.forEach(([n, f]) => cv.addEventListener(n, f));
    cv.addEventListener("wheel", wheel, { passive: false });
    return () => {
        heard.forEach(([n, f]) => cv.removeEventListener(n, f));
        cv.removeEventListener("wheel", wheel);
    };
}
