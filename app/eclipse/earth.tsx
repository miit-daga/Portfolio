"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { sayCovered, type Spot } from "@/lib/eclipse-view";
import { middleAt, skyAt, type Crossing } from "@/lib/eclipse-shadow";
import { eyeOver, onDisc, type Eye } from "@/lib/globe-view";
import { gsap, useMotion } from "@/lib/motion";
import { useHand, useSize } from "@/lib/use-globe";
import { globeIn, makeGlobe } from "./globe";
import { SAME_MS } from "./use-eclipses";

// The Moon's shadow going over the Earth: the line its middle takes, where it is now, and
// the place that was asked for. It can be turned, and pressed anywhere to look from there.

const LETTER = 7.4; // about how wide one is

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
    // (the same eclipse seen from somewhere else leaves it turned as it was)
    const first = useRef(crossing);
    if (Math.abs(crossing.whole.peak - first.current.whole.peak) > SAME_MS) first.current = crossing;
    const { over, hand } = useHand(first.current.heart, globe, onPick);
    const eye = useMemo(() => eyeOver(over), [over]);
    useMotion(box, (el) => void gsap.from(el, { opacity: 0, duration: 0.7, ease: "power2.out" }));
    useEffect(() => {
        const cv = canvas.current;
        if (!cv) return;
        const made = makeGlobe(cv, () => setCome((n) => n + 1));
        setDrawn(made);
        // (given back once it's off the page; React may only be running this twice over)
        return () => void (!cv.isConnected && made?.dispose());
    }, []);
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
