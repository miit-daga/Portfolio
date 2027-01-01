"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { scrollToSection } from "@/lib/scroll-to-section";
import { SECTIONS } from "@/constants/sections";
import { placeOf, usePresence } from "@/lib/presence";
import { CalmLoop } from "./calm-loop";

// Vertical flight-path minimap pinned to the right edge (desktop only).
// Each section is a tiny waypoint planet at its true position along the
// journey; a glowing ship marker tracks the live scroll position. Clicking a
// waypoint glides there (with hyperspace streaks on long jumps, same as the
// navbar). The hero sits at the top as the launchpad. Dragging along the rail
// scrubs the page, the ship under the pointer; a press that doesn't move is
// still a click on the waypoint.
//
// Waypoint colours are derived from constants/sections.ts, so a planet here
// always matches the heading, divider and ambient tint of the section it flies
// to. This file used to carry a second, conflicting palette.
const darken = (rgb: [number, number, number], f: number) =>
    `rgb(${rgb.map((c) => Math.round(c * f)).join(", ")})`;

const WAYPOINTS: { id: string; label: string; planet: React.CSSProperties; ringed?: boolean }[] = [
    {
        id: "",
        label: "Launchpad",
        planet: {
            background: "radial-gradient(circle at 35% 30%, #ffffff, #cbd5e1 60%, #64748b)",
            boxShadow: "0 0 6px rgba(226,232,240,0.8)",
        },
    },
    ...SECTIONS.map((s) => ({
        id: s.id,
        // "Skills & Achievements" is too wide for the rail; the others read fine.
        label: s.id === "skills-achievements" ? "Skills" : s.label,
        ringed: s.id === "projects",
        planet: {
            background: `radial-gradient(circle at 35% 30%, ${s.light}, ${s.hex} 60%, ${darken(s.rgb, 0.55)})`,
            boxShadow: `0 0 6px rgba(${s.rgb.join(",")},0.8)`,
        } as React.CSSProperties,
    })),
];

export const FlightPath = () => {
    const reduce = useReducedMotion();
    const { scrollYProgress } = useScroll();
    const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });
    const markerTop = useTransform(reduce ? scrollYProgress : smooth, (v) => `${v * 100}%`);

    // While mounted, globals.css hides the document scrollbar on lg+ screens -
    // the minimap takes over as the page's position indicator there
    useEffect(() => {
        document.documentElement.classList.add("flight-path-active");
        return () => document.documentElement.classList.remove("flight-path-active");
    }, []);

    // Other explorers aboard (lib/presence.ts), by the waypoint they're at
    const { explorers } = usePresence();
    const aboard = WAYPOINTS.map((w) => explorers.filter((e) => e.section === (w.id || "hero")));

    // True position of each waypoint along the scroll range (0..1)
    const [fracs, setFracs] = useState<number[]>([]);
    const [activeIdx, setActiveIdx] = useState(0);
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
    // Absolute section tops, cached at measure time so the scroll handler
    // doesn't walk the offset chain on every scroll tick
    const topsRef = useRef<number[]>([]);

    // Scrubbing: the pointer is captured only once it has moved a few pixels,
    // so a plain click still lands on its waypoint's button
    const railRef = useRef<HTMLDivElement>(null);
    const drag = useRef<{ y: number; on: boolean; id: number } | null>(null);
    const swallowClick = useRef(false);
    const [dragging, setDragging] = useState(false);
    const scrubTo = (clientY: number) => {
        const rail = railRef.current;
        if (!rail) return;
        const r = rail.getBoundingClientRect();
        const f = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: f * max, behavior: "instant" as ScrollBehavior });
        // The ship follows the pointer, not the spring
        smooth.jump(f);
    };
    const onPointerDown = (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        drag.current = { y: e.clientY, on: false, id: e.pointerId };
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const d = drag.current;
        if (!d) return;
        if (!d.on) {
            // (let go off the rail before it was captured: no pointerup ever came)
            if (!(e.buttons & 1)) {
                drag.current = null;
                return;
            }
            if (Math.abs(e.clientY - d.y) < 4) return;
            d.on = true;
            railRef.current?.setPointerCapture(d.id);
            setDragging(true);
            setHoveredIdx(null);
        }
        scrubTo(e.clientY);
    };
    const onPointerEnd = () => {
        const d = drag.current;
        drag.current = null;
        if (!d?.on) return;
        setDragging(false);
        // The click that follows a drag isn't a click on a waypoint
        swallowClick.current = true;
        setTimeout(() => (swallowClick.current = false), 0);
    };

    useEffect(() => {
        // Layout position up the offset chain - immune to the reveal animations'
        // translateY (getBoundingClientRect would include those transforms).
        const offsetTopOf = (el: HTMLElement) => {
            let y = 0;
            let node: HTMLElement | null = el;
            while (node) {
                y += node.offsetTop;
                node = node.offsetParent as HTMLElement | null;
            }
            return y;
        };
        const tops = () =>
            WAYPOINTS.map((w) => {
                if (!w.id) return 0;
                const el = document.getElementById(w.id);
                return el ? offsetTopOf(el) : 0;
            });

        const measure = () => {
            const max = document.documentElement.scrollHeight - window.innerHeight;
            if (max <= 0) return;
            topsRef.current = tops();
            const next = topsRef.current.map((t) => Math.min(1, Math.max(0, t / max)));
            setFracs((prev) =>
                prev.length === next.length && prev.every((p, i) => Math.abs(p - next[i]) < 0.001) ? prev : next,
            );
        };
        const onScroll = () => {
            const center = window.scrollY + window.innerHeight / 2;
            let current = 0;
            for (let i = 0; i < topsRef.current.length; i++) if (topsRef.current[i] <= center) current = i;
            setActiveIdx(current);
        };

        measure();
        onScroll();
        // Re-measure whenever the page height changes (async Projects load,
        // images, reveals settling) so waypoints stay in sync.
        const ro = new ResizeObserver(measure);
        ro.observe(document.body);
        window.addEventListener("resize", measure);
        window.addEventListener("scroll", onScroll, { passive: true });
        const t = setTimeout(measure, 800); // safety net
        return () => {
            ro.disconnect();
            window.removeEventListener("resize", measure);
            window.removeEventListener("scroll", onScroll);
            clearTimeout(t);
        };
    }, []);

    if (fracs.length === 0) {
        return null;
    }

    return (
        // The centring translate lives on this static nav: putting x/y motion
        // values on the same element would overwrite the Tailwind transform
        // and let the track hang below centre, into the back-to-top rocket
        <nav
            aria-label="Section minimap"
            className="fixed right-4 top-1/2 z-[5500] hidden -translate-y-1/2 lg:block [@media(max-height:540px)]:lg:hidden"
        >
            <motion.div
                ref={railRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onClickCapture={(e) => {
                    if (!swallowClick.current) return;
                    swallowClick.current = false;
                    e.preventDefault();
                    e.stopPropagation();
                }}
                style={dragging ? { cursor: "grabbing" } : undefined}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                // Height is clamped so the centred track always clears the
                // back-to-top rocket parked in the bottom-right corner
                className="relative h-[min(44vh,400px,calc(100vh-320px))] w-4 touch-none select-none"
            >
                {/* Route line */}
                <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-white/20 to-transparent" />

                {/* Ship marker */}
                {/* (it rides a full-height layer moved by transform, not top:
                    same position, no layout work per scroll frame) */}
                <motion.div className="pointer-events-none absolute inset-0 z-10" style={{ y: markerTop }}>
                <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
                    {!reduce && (
                        <CalmLoop
                            className="absolute -inset-1.5 block rounded-full bg-teal-400/40 blur-[3px]"
                            frames={{ scale: [1, 1.5, 1], opacity: [0.4, 0.8, 0.4] }}
                            duration={1.6}
                            ease={[0.42, 0, 0.58, 1]}
                        />
                    )}
                    <div
                        className="relative h-[7px] w-[7px] rounded-full"
                        style={{
                            background: "radial-gradient(circle at 35% 30%, #ffffff, #5eead4 70%)",
                            boxShadow: "0 0 8px rgba(45,212,191,0.95)",
                        }}
                    />
                </div>
                </motion.div>

                {/* Other explorers: faint ships beside the section they're reading */}
                {aboard.map((here, i) =>
                    here.length ? (
                        <span
                            key={`aboard-${WAYPOINTS[i].id || "hero"}`}
                            title={`${here.length === 1 ? "An explorer" : `${here.length} explorers`} here · ${[...new Set(here.map(placeOf))].join(", ")}`}
                            className="group/aboard absolute -left-3 flex -translate-y-1/2 items-center gap-0.5"
                            style={{ top: `${fracs[i] * 100}%` }}
                        >
                            <CalmLoop className="block h-[5px] w-[5px] rounded-full bg-sky-200 shadow-[0_0_6px_rgba(165,214,240,0.9)]" />
                            {here.length > 1 && <span className="font-mono text-[9px] leading-none text-sky-200/80">{here.length}</span>}
                            <span className="pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 whitespace-nowrap rounded-full border border-sky-200/30 bg-black/75 px-2 py-0.5 font-mono text-[10px] tracking-wide text-sky-100 opacity-0 backdrop-blur-sm transition-opacity group-hover/aboard:opacity-100">
                                {here.length === 1 ? "An explorer" : `${here.length} explorers`} here · {[...new Set(here.map(placeOf))].slice(0, 3).join(", ")}
                            </span>
                        </span>
                    ) : null,
                )}

                {/* Waypoint planets */}
                {WAYPOINTS.map((w, i) => {
                    const isActive = activeIdx === i;
                    const showLabel = hoveredIdx === i || (hoveredIdx === null && isActive);
                    return (
                        <button
                            key={w.id || "hero"}
                            type="button"
                            aria-label={`Go to ${w.label}`}
                            aria-current={isActive ? "true" : undefined}
                            onClick={() => scrollToSection(w.id ? `#${w.id}` : "#")}
                            onMouseEnter={() => setHoveredIdx(i)}
                            onMouseLeave={() => setHoveredIdx(null)}
                            className="group absolute left-1/2 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                            style={{ top: `${fracs[i] * 100}%` }}
                        >
                            <span
                                className="relative block rounded-full transition-all duration-300"
                                style={{
                                    width: isActive ? 9 : 6,
                                    height: isActive ? 9 : 6,
                                    opacity: isActive || hoveredIdx === i ? 1 : 0.65,
                                    ...w.planet,
                                }}
                            >
                                {/* Saturn-style ring on the Projects waypoint */}
                                {w.ringed && (
                                    <span
                                        aria-hidden
                                        className="absolute left-1/2 top-1/2 rounded-[50%] border border-amber-300/70"
                                        style={{
                                            width: "200%",
                                            height: "70%",
                                            transform: "translate(-50%, -50%) rotate(-24deg)",
                                        }}
                                    />
                                )}
                            </span>
                            {/* Label: shown for the hovered waypoint, else the active one */}
                            <span
                                className="pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 whitespace-nowrap rounded-full border border-teal-400/30 bg-black/75 px-2 py-0.5 font-mono text-[11px] tracking-wide text-teal-200 backdrop-blur-sm transition-opacity duration-200"
                                style={{ opacity: showLabel ? 1 : 0 }}
                            >
                                {w.label}
                            </span>
                        </button>
                    );
                })}
            </motion.div>
        </nav>
    );
};
