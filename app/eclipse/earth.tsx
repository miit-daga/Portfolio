"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { sayCovered, type Spot } from "@/lib/eclipse-view";
import { middleAt, skyAt, type Crossing } from "@/lib/eclipse-shadow";
import { eyeOver, onDisc, underPoint, type Eye } from "@/lib/globe-view";
import { gsap, useMotion } from "@/lib/motion";
import { globeIn, makeGlobe } from "./globe";

// The Moon's shadow going over the Earth: the line its middle takes, where it is now, and
// the place that was asked for. It can be turned, and pressed anywhere to look from there.

const STILL_PX = 6; // moved less than this, it's a press and not a turn
const STEEPEST = 80;
const LETTER = 7.4; // about how wide one is

function useSize(box: React.RefObject<HTMLElement | null>) {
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
function useHand(from: Spot, globe: { x: number; y: number; r: number } | null, onPick: (p: Spot) => void) {
    const [over, setOver] = useState(from);
    useEffect(() => setOver(from), [from]);
    const held = useRef<{ x: number; y: number; over: Spot; moved: boolean } | null>(null);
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
    return { over, hand: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: drop } };
}

type Marks = { wide: number; eye: Eye; globe: { x: number; y: number; r: number }; crossing: Crossing; t: number; place: Spot & { name: string }; covered: number };
/** What's written on it. */
function Written({ wide, eye, globe, crossing, t, place, covered }: Marks) {
    const at = (p: Spot) => {
        const d = onDisc(eye, p);
        return d && { x: globe.x + d.x * globe.r, y: globe.y - d.y * globe.r };
    };
    const path = crossing.path.reduce((d, p) => {
        const s = at(p);
        return s ? `${d}${d.endsWith("|") ? "M" : "L"}${s.x.toFixed(1)} ${s.y.toFixed(1)}` : d.endsWith("|") ? d : `${d}|`;
    }, "|").replaceAll("|", "");
    const middle = middleAt(t);
    const [dark, home] = [middle && at(middle), at(place)];
    const label = `${place.name}, ${covered < 0.0005 ? "nothing covered" : `${sayCovered(covered)} covered`}`;
    // (kept on the picture; and the two are written away from each other, so they never cross)
    const long = label.length * LETTER;
    const from = Math.max(8, Math.min(wide - long - 8, (home?.x ?? 0) - long / 2));
    const above = !!home && !!dark && dark.y > home.y + 4;
    return (
        <g fill="#fff" fontSize="14" fontWeight="600" paintOrder="stroke" stroke="#000" strokeWidth="3.5" strokeLinejoin="round">
            <path d={path} fill="none" stroke="#fde047" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
            {middle && dark && (
                <>
                    <circle cx={dark.x} cy={dark.y} r="9" fill="none" stroke="#fde047" strokeWidth="2.5" />
                    <text x={dark.x} y={dark.y + (above ? 28 : -17)} textAnchor="middle" fill="#fef08a">{middle.total ? "Dark here now" : "A ring of fire here now"}</text>
                </>
            )}
            {home && (
                <>
                    <circle cx={home.x} cy={home.y} r="5" fill="#f87171" stroke="#fff" strokeWidth="2" />
                    <text x={from} y={home.y + (above ? -14 : 25)}>{label}</text>
                </>
            )}
        </g>
    );
}

type Props = { crossing: Crossing; t: number; place: Spot & { name: string }; covered: number; onPick: (p: Spot) => void };
export function Earth({ crossing, t, place, covered, onPick }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const [drawn, setDrawn] = useState<ReturnType<typeof makeGlobe>>(null);
    const [come, setCome] = useState(0);
    const size = useSize(box);
    const globe = useMemo(() => size && globeIn(size.w, size.h), [size]);
    const { over, hand } = useHand(crossing.heart, globe, onPick);
    const eye = useMemo(() => eyeOver(over), [over]);
    useMotion(box, (el) => void gsap.from(el, { opacity: 0, duration: 0.7, ease: "power2.out" }));
    useEffect(() => void (canvas.current && setDrawn(makeGlobe(canvas.current, () => setCome((n) => n + 1)))), []);
    // (drawn only when something on it has changed)
    useEffect(() => {
        if (size) drawn?.paint(skyAt(t), eye);
    }, [drawn, t, eye, size, come]);
    return (
        <div ref={box} {...hand} className="absolute inset-0 touch-pan-y cursor-grab active:cursor-grabbing">
            <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
            <svg role="img" aria-label="The Earth, with the Moon's shadow on it" className="absolute inset-0 h-full w-full select-none">{size && globe && <Written wide={size.w} eye={eye} globe={globe} crossing={crossing} t={t} place={place} covered={covered} />}</svg>
        </div>
    );
}
