import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { eyeOver, underPoint } from "@/lib/globe-view";

// A globe under a hand (app/eclipse, app/quakes): dragged, it turns; pressed, it says where.

const STILL_PX = 6; // moved less than this, it's a press and not a turn
const STEEPEST = 80;
type Place = { lat: number; lon: number };

/** How big a box is on the page. */
export function useSize(box: RefObject<HTMLElement | null>) {
    const [size, setSize] = useState<{ w: number; h: number } | null>(null);
    useEffect(() => {
        if (!box.current) return;
        const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
        watch.observe(box.current);
        return () => watch.disconnect();
    }, [box]);
    return size;
}

/** Turning it, and pressing it. */
export function useHand(from: Place, globe: { x: number; y: number; r: number } | null, onPick: (p: Place) => void) {
    const [over, setOver] = useState(from);
    useEffect(() => setOver(from), [from]);
    const held = useRef<{ x: number; y: number; over: Place; moved: boolean } | null>(null);
    const down = (e: PointerEvent) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = { x: e.clientX, y: e.clientY, over, moved: false };
    };
    const move = (e: PointerEvent) => {
        const h = held.current;
        if (!h || !globe) return;
        const [dx, dy] = [e.clientX - h.x, e.clientY - h.y];
        h.moved ||= Math.hypot(dx, dy) > STILL_PX;
        const deg = 180 / Math.PI / globe.r;
        if (h.moved) setOver({ lat: Math.max(-STEEPEST, Math.min(STEEPEST, h.over.lat + dy * deg)), lon: h.over.lon - dx * deg });
    };
    const up = (e: PointerEvent) => {
        const h = held.current;
        held.current = null;
        if (!h || h.moved || !globe) return;
        const box = e.currentTarget.getBoundingClientRect();
        const p = underPoint(eyeOver(over), (e.clientX - box.left - globe.x) / globe.r, (globe.y - e.clientY + box.top) / globe.r);
        if (p) onPick(p);
    };
    const drop = () => void (held.current = null);
    return { over, /** turns it, by itself */ turn: setOver, /** whether it's in someone's hand */ isHeld: () => !!held.current, hand: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: drop } };
}
