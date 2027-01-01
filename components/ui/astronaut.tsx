"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { onBeat } from "@/lib/calm";
import { kolkataNow } from "@/lib/kolkata";
import { afterPortrait } from "@/lib/first-picture";
import { ATTACH, FRAME, NOZZLES, SHEET_STYLE, VISOR, WAVE, turnFrame, type Pt } from "./astronaut-frames";

// A little astronaut floating in the hero, on a tether.
//
//   Toss him and he drifts until the cable goes taut and hauls him back.
//   Throw him hard enough and the cable snaps: he tumbles off-screen, then
//   jetpacks home trailing exhaust, and the cable clips back on.
//   He keeps Kolkata's hours (lib/kolkata.ts): awake he waves now and then;
//   while the hero's status chip says "probably asleep" he dozes, and a click
//   startles him awake for a while.
//   His visor glint follows the cursor.
//   When the idle alien waves at him, he waves back (or wakes up to).
//
// One requestAnimationFrame loop drives position, bob, cable and exhaust by
// writing transforms directly, and it only runs while the hero is on screen.
// Reduced motion gets a still astronaut on a slack cable.
//
// He's NASA's own model of its spacewalking suit, photographed once by a path
// tracer: at rest, through a wave and through a full turn, so that thrown he
// really tumbles (astronaut-frames.ts). The page only shows the pictures.

// Cable: anchored off to the upper left, long enough to hang slack at rest
const ANCHOR: Pt = { x: -130, y: -90 };
const CABLE_LEN = 235;
// A release faster than this (px/s) snaps the cable
const SNAP_SPEED = 2100;
const RETURN_MS = 1700;
const EXHAUST_POOL = 28;

type Mode = "idle" | "drag" | "free" | "snapped" | "return";

export const AstronautBuddy = ({ className }: { className?: string }) => {
    const reduce = useReducedMotion();
    const rootRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const sheetRef = useRef<HTMLDivElement>(null);
    const stillRef = useRef<HTMLImageElement>(null);
    const glintRef = useRef<HTMLSpanElement>(null);
    const cableRef = useRef<SVGGElement>(null);
    const exhaustRef = useRef<HTMLDivElement>(null);
    const [asleep, setAsleep] = useState(false);
    const [startled, setStartled] = useState(false);
    // The sheet he moves by comes once the page has settled; the still is there from the start
    const [moves, setMoves] = useState(false);
    useEffect(() => {
        if (reduce) return;
        const id = window.setTimeout(() => {
            const sheet = new Image();
            sheet.onload = () => setMoves(true);
            // (on a slow line the hero's portrait may still be on its way: it goes first)
            afterPortrait(() => (sheet.src = "/hero/astronaut-moves.webp"));
        }, 2500);
        return () => window.clearTimeout(id);
    }, [reduce]);
    const sleepRef = useRef(false);
    const wakeUntil = useRef(0);

    // Kolkata's hours decide whether he sleeps; a click keeps him up a while
    useEffect(() => {
        const check = () => {
            const night = kolkataNow().mood.label === "probably asleep";
            const next = night && Date.now() > wakeUntil.current;
            sleepRef.current = next;
            setAsleep(next);
        };
        check();
        const id = setInterval(check, 15000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        const root = rootRef.current;
        const body = bodyRef.current;
        const cable = cableRef.current;
        const exhaustLayer = exhaustRef.current;
        if (!root || !body || !cable || !exhaustLayer) return;
        const size = { w: root.offsetWidth, h: root.offsetHeight };
        const measure = () => Object.assign(size, { w: root.offsetWidth, h: root.offsetHeight });
        const on = (p: Pt): Pt => ({ x: p.x * size.w, y: p.y * size.h });

        // --- Which picture of him is up ---
        const sheet = sheetRef.current;
        let shown = "rest";
        const show = (f: string) => {
            if (f === shown || !sheet?.style.backgroundImage) return; // (the sheet isn't here yet)
            shown = f;
            const { x, y } = FRAME[f];
            sheet.style.backgroundPosition = `${x}% ${y}%`;
            // At rest it's the still underneath, sharp from the first paint
            sheet.style.opacity = f === "rest" ? "0" : "1";
            if (stillRef.current) stillRef.current.style.opacity = f === "rest" ? "1" : "0";
        };
        let waveAt = -1; // when the wave playing began
        let turn = 0; // how far round he has turned, in 24ths
        let turnV = 0;

        const pos: Pt = { x: 0, y: 0 };
        const vel: Pt = { x: 0, y: 0 };
        let angle = 0;
        let spin = 0;
        let mode: Mode = "idle";
        let tethered = true;
        let cableAlpha = 1;
        let t0 = performance.now();
        let last = t0;
        let releasedAt = 0;
        let snappedAt = 0;
        let ret: { from: Pt; start: number } | null = null;
        let drag: { dx: number; dy: number; samples: { x: number; y: number; t: number }[]; downAt: number; moved: boolean } | null = null;
        let onScreen = true;
        let leave: (() => void) | null = null; // the page's shared rhythm, while he's on the screen

        // Exhaust particles: a fixed pool of dots, reused
        const puffs = Array.from({ length: EXHAUST_POOL }, () => {
            const el = document.createElement("span");
            el.className = "absolute rounded-full pointer-events-none";
            Object.assign(el.style, { left: "0", top: "0", width: "6px", height: "6px", opacity: "0" });
            exhaustLayer.appendChild(el);
            return { el, x: 0, y: 0, vx: 0, vy: 0, life: 1, max: 1, gold: false };
        });
        let puffIdx = 0;
        const puff = (x: number, y: number, vx: number, vy: number, gold = false) => {
            const p = puffs[puffIdx++ % puffs.length];
            Object.assign(p, { x, y, vx, vy, life: 0, max: 0.45 + Math.random() * 0.3, gold });
        };

        // A point on the art, rotated with the body, in root coordinates
        const onArt = (pt: Pt, bob: number): Pt => {
            const cx = size.w / 2;
            const cy = size.h / 2;
            const dx = pt.x - cx;
            const dy = pt.y - cy;
            const c = Math.cos(angle);
            const s = Math.sin(angle);
            return { x: pos.x + cx + dx * c - dy * s, y: pos.y + bob + cy + dx * s + dy * c };
        };

        const offScreen = () => {
            const r = body.getBoundingClientRect();
            return r.right < -40 || r.left > window.innerWidth + 40 || r.bottom < -40 || r.top > window.innerHeight + 40;
        };

        const step = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const t = (now - t0) / 1000;
            const sleeping = sleepRef.current;

            if (mode === "free" || mode === "snapped") {
                pos.x += vel.x * dt;
                pos.y += vel.y * dt;
                const damp = Math.pow(0.35, dt); // near-frictionless, it is space
                vel.x *= damp;
                vel.y *= damp;
                if (mode === "free") {
                    // Cable: once taut, it hauls him back and eats the outward speed
                    const at = on(ATTACH);
                    const bx = pos.x + at.x - ANCHOR.x;
                    const by = pos.y + at.y - ANCHOR.y;
                    const dist = Math.hypot(bx, by);
                    if (dist > CABLE_LEN) {
                        const nx = bx / dist;
                        const ny = by / dist;
                        const out = vel.x * nx + vel.y * ny;
                        if (out > 0) {
                            vel.x -= out * nx * 1.4;
                            vel.y -= out * ny * 1.4;
                            spin += out * 0.004 * (Math.random() > 0.5 ? 1 : -1);
                            turnV += out * 0.02;
                        }
                        pos.x -= nx * (dist - CABLE_LEN) * 0.5;
                        pos.y -= ny * (dist - CABLE_LEN) * 0.5;
                    }
                    // A second after release he starts drifting back to his post
                    if (now - releasedAt > 900) {
                        vel.x += -pos.x * 1.6 * dt;
                        vel.y += -pos.y * 1.6 * dt;
                    }
                    if (Math.hypot(pos.x, pos.y) < 1.5 && Math.hypot(vel.x, vel.y) < 8 && Math.abs(angle) < 0.02) {
                        pos.x = pos.y = vel.x = vel.y = spin = angle = 0;
                        mode = "idle";
                    }
                } else if (offScreen() || now - snappedAt > 2200) {
                    mode = "return";
                    ret = { from: { ...pos }, start: now };
                }
                angle += spin * dt;
                spin *= Math.pow(0.5, dt);
                if (mode === "free" && now - releasedAt > 900) angle += -angle * 1.8 * dt;
            } else if (mode === "return" && ret) {
                const u = Math.min(1, (now - ret.start) / RETURN_MS);
                const e = 1 - Math.pow(1 - u, 3);
                // A curve that swings in from above, not a straight line
                const cx = ret.from.x * 0.3;
                const cy = Math.min(ret.from.y, 0) - 120;
                const px = (1 - e) * (1 - e) * ret.from.x + 2 * (1 - e) * e * cx;
                const py = (1 - e) * (1 - e) * ret.from.y + 2 * (1 - e) * e * cy;
                const mvx = (px - pos.x) / Math.max(dt, 0.001);
                const mvy = (py - pos.y) / Math.max(dt, 0.001);
                pos.x = px;
                pos.y = py;
                angle += (Math.max(-0.5, Math.min(0.5, mvx * 0.0008)) - angle) * 6 * dt;
                // Jetpack: two plumes, opposite the direction of travel
                for (const n of NOZZLES) {
                    const p = onArt(on(n), 0);
                    const sp = Math.hypot(mvx, mvy) || 1;
                    puff(p.x, p.y, (-mvx / sp) * 90 + (Math.random() - 0.5) * 30, (-mvy / sp) * 90 + 40 + Math.random() * 30);
                }
                if (u >= 1) {
                    pos.x = pos.y = angle = spin = 0;
                    vel.x = vel.y = 0;
                    mode = "idle";
                    tethered = true;
                    ret = null;
                }
            }

            // Turning: he keeps what the throw gave him, then comes round to face the page again
            if (mode === "free" || mode === "snapped") {
                turn += turnV * dt;
                turnV *= Math.pow(0.5, dt);
            }
            if (mode === "return" || mode === "idle" || (mode === "free" && now - releasedAt > 900)) {
                turnV *= Math.pow(0.02, dt);
                turn += turnV * dt + (Math.round(turn / 24) * 24 - turn) * Math.min(1, 2.6 * dt);
                if (Math.abs(turn - Math.round(turn / 24) * 24) < 0.4) turn = turnV = 0;
            }
            const waved = waveAt < 0 ? -1 : Math.floor((now - waveAt) / WAVE.ms);
            if (waved >= WAVE.frames.length) waveAt = -1;
            show(turn ? turnFrame(turn) : waved >= 0 && waved < WAVE.frames.length ? WAVE.frames[waved] : "rest");
            if (glintRef.current) glintRef.current.style.opacity = turn ? "0" : sleeping ? "0.2" : "1";

            // Cable fades out on a snap, back in once he is home
            cableAlpha += ((tethered ? 1 : 0) - cableAlpha) * Math.min(1, dt * (tethered ? 3 : 14));

            // Idle bob: slower and lower while asleep
            const bobAmp = mode === "idle" ? (sleeping ? 3 : 8) : 0;
            const bobT = sleeping ? t * 0.55 : t;
            const bob = Math.sin((bobT * 2 * Math.PI) / 6.5) * bobAmp;
            const rest = mode === "idle" ? (sleeping ? -0.2 : Math.sin((bobT * 2 * Math.PI) / 6.5 + 1) * 0.08) : 0;
            body.style.transform = `translate(${pos.x}px, ${pos.y + bob}px) rotate(${angle + rest}rad)`;

            // Cable: slack droops, taut is straight
            const b = onArt(on(ATTACH), bob);
            const dist = Math.hypot(b.x - ANCHOR.x, b.y - ANCHOR.y);
            const slack = Math.max(0, CABLE_LEN - dist) / CABLE_LEN;
            const mx = (ANCHOR.x + b.x) / 2;
            const my = (ANCHOR.y + b.y) / 2 + slack * 110;
            const line = `M ${ANCHOR.x} ${ANCHOR.y} Q ${mx} ${my} ${b.x} ${b.y}`;
            for (const strand of cable.children) strand.setAttribute("d", line);
            cable.style.opacity = String(cableAlpha * 0.85);

            // Exhaust
            for (const p of puffs) {
                if (p.life >= p.max) {
                    if (p.el.style.opacity !== "0") p.el.style.opacity = "0";
                    continue;
                }
                p.life += dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                const k = 1 - p.life / p.max;
                p.el.style.opacity = String(p.gold ? k : k * 0.6);
                p.el.style.background = p.gold ? "radial-gradient(#fff, #fde68a 45%, transparent 70%)" : "radial-gradient(rgba(255,255,255,0.75), rgba(203,225,255,0.28) 45%, transparent 70%)";
                p.el.style.transform = `translate(${p.x - 3}px, ${p.y - 3}px) scale(${p.gold ? 0.8 + (1 - k) : 0.8 + (1 - k) * 3.6})`;
            }

            if (!onScreen) letGo();
        };

        const letGo = () => {
            leave?.();
            leave = null;
        };
        const start = () => {
            if (!leave) {
                last = performance.now();
                // (drifting at his post he moves slowly; thrown, dragged or flying back, at every frame)
                leave = onBeat(step, () => mode !== "idle" || puffs.some((p) => p.life < p.max));
            }
        };

        // --- Pointer: drag to toss, click to wake or wave ---
        const onDown = (e: PointerEvent) => {
            if (e.button !== 0 || mode === "return" || mode === "snapped") return;
            e.preventDefault();
            body.setPointerCapture(e.pointerId);
            const r = root.getBoundingClientRect();
            drag = { dx: e.clientX - r.left - pos.x, dy: e.clientY - r.top - pos.y, samples: [], downAt: performance.now(), moved: false };
            mode = "drag";
            vel.x = vel.y = 0;
        };
        const onMove = (e: PointerEvent) => {
            if (!drag) return;
            const r = root.getBoundingClientRect();
            const nx = e.clientX - r.left - drag.dx;
            const ny = e.clientY - r.top - drag.dy;
            if (Math.hypot(nx - pos.x, ny - pos.y) > 3) drag.moved = true;
            pos.x = nx;
            pos.y = ny;
            const tnow = performance.now();
            drag.samples.push({ x: nx, y: ny, t: tnow });
            drag.samples = drag.samples.filter((s) => tnow - s.t < 90);
        };
        const onUp = () => {
            if (!drag) return;
            const d = drag;
            drag = null;
            const now = performance.now();
            if (!d.moved && now - d.downAt < 400) {
                mode = "free";
                releasedAt = now - 900;
                onClickBody();
                return;
            }
            // (only the moves just before letting go: a pointer held still throws nothing)
            const s = d.samples.filter((m) => now - m.t < 90);
            if (s.length >= 2) {
                const a = s[0];
                const z = s[s.length - 1];
                const dtS = Math.max(0.016, (z.t - a.t) / 1000);
                vel.x = (z.x - a.x) / dtS;
                vel.y = (z.y - a.y) / dtS;
            }
            spin = vel.x * 0.0035;
            turnV = Math.max(-40, Math.min(40, vel.x * 0.022));
            releasedAt = now;
            const speed = Math.hypot(vel.x, vel.y);
            if (speed > SNAP_SPEED && tethered) {
                // The cable gives: a spark where it parted, then he is loose
                tethered = false;
                mode = "snapped";
                snappedAt = now;
                const b = onArt(on(ATTACH), 0);
                for (let i = 0; i < 8; i++) {
                    const a = (i / 8) * Math.PI * 2;
                    puff(b.x, b.y, Math.cos(a) * 160, Math.sin(a) * 160, true);
                }
            } else {
                mode = "free";
            }
        };

        const onClickBody = () => {
            if (sleepRef.current) {
                wakeUntil.current = Date.now() + 25000;
                sleepRef.current = false;
                setAsleep(false);
                setStartled(true);
                setTimeout(() => setStartled(false), 1400);
                body.animate(
                    [{ translate: "0 0" }, { translate: "0 -10px" }, { translate: "-3px -4px" }, { translate: "3px -6px" }, { translate: "0 0" }],
                    { duration: 500, easing: "ease-out" },
                );
                setTimeout(() => wave(), 700);
            } else {
                wave();
            }
        };

        // One wave at a time: the timed wave could land mid-click-wave
        const wave = () => {
            if (sleepRef.current || waveAt >= 0 || mode === "snapped") return;
            waveAt = performance.now();
        };

        // Awake, he waves every so often
        let waveTimer: ReturnType<typeof setTimeout>;
        const scheduleWave = () => {
            waveTimer = setTimeout(() => {
                if (mode === "idle" && onScreen) wave();
                scheduleWave();
            }, 11000 + Math.random() * 9000);
        };

        // The light in his visor leans toward the cursor
        const onPointer = (e: PointerEvent) => {
            const g = glintRef.current;
            if (!g || !onScreen) return;
            const r = body.getBoundingClientRect();
            const dx = e.clientX - (r.left + r.width * VISOR.x);
            const dy = e.clientY - (r.top + r.height * VISOR.y);
            const d = Math.hypot(dx, dy) || 1;
            g.style.transform = `translate(${(dx / d) * size.w * 0.045}px, ${(dy / d) * size.h * 0.03}px)`;
        };

        const io = new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting;
            if (onScreen) start();
        });
        io.observe(root);

        if (reduce) {
            // Still: draw the slack cable once and stop
            step(performance.now());
            letGo();
            io.disconnect();
            return () => puffs.forEach((p) => p.el.remove());
        }

        // The idle alien waves at him from across the hero (idle-alien.tsx):
        // he waves back, or at night wakes with a start and then waves
        let helloTimer: ReturnType<typeof setTimeout>;
        const onHello = () => {
            clearTimeout(helloTimer);
            helloTimer = setTimeout(() => onClickBody(), 600);
        };
        window.addEventListener("alien-hello", onHello);
        window.addEventListener("resize", measure);

        body.addEventListener("pointerdown", onDown);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
        window.addEventListener("pointermove", onPointer, { passive: true });
        scheduleWave();
        start();

        return () => {
            letGo();
            clearTimeout(waveTimer);
            clearTimeout(helloTimer);
            window.removeEventListener("alien-hello", onHello);
            window.removeEventListener("resize", measure);
            io.disconnect();
            body.removeEventListener("pointerdown", onDown);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
            window.removeEventListener("pointermove", onPointer);
            puffs.forEach((p) => p.el.remove());
        };
    }, [reduce]);

    return (
        <div ref={rootRef} className={`pointer-events-none absolute z-[55] h-[112px] w-[90px] lg:h-[146px] lg:w-[117px] ${className ?? ""}`}>
            {/* Cable, drawn behind him in the same coordinates: braided steel in a white sheath */}
            <svg aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1">
                <g ref={cableRef} fill="none" strokeLinecap="round">
                    <path stroke="#64748b" strokeWidth="2.6" />
                    <path stroke="#e2e8f0" strokeWidth="1.5" />
                    <path stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="1.2 3.2" />
                </g>
            </svg>
            <div ref={exhaustRef} aria-hidden className="pointer-events-none absolute left-0 top-0" />

            <div
                ref={bodyRef}
                role="img"
                // (with motion turned down he only floats, so nothing is offered)
                aria-label={`A ${asleep ? "sleeping" : "floating"} astronaut on a tether.${reduce ? "" : asleep ? " Click to wake him." : " Drag to toss him; throw hard to snap the cable."}`}
                className={`pointer-events-auto absolute left-0 top-0 h-full w-full touch-none select-none ${reduce ? "" : "cursor-grab active:cursor-grabbing"}`}
                style={{ transformOrigin: "50% 50%" }}
            >
                <div className="relative h-full w-full transition-[filter] duration-700" style={{ filter: asleep ? "brightness(0.72) saturate(0.85)" : undefined }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- 6 KB, already its exact size */}
                    <img ref={stillRef} src="/hero/astronaut.webp" alt="" draggable={false} className="absolute inset-0 h-full w-full" />
                    <div ref={sheetRef} aria-hidden className="absolute inset-0 opacity-0" style={moves ? SHEET_STYLE : undefined} />
                    <span
                        ref={glintRef}
                        aria-hidden
                        className="absolute h-[7%] w-[9%] rounded-full mix-blend-screen transition-[transform,opacity] duration-300 ease-out"
                        style={{ left: `${(VISOR.x - 0.045) * 100}%`, top: `${(VISOR.y - 0.035) * 100}%`, background: "radial-gradient(rgba(255,244,214,0.85), rgba(255,214,130,0.3) 45%, transparent 70%)" }}
                    />
                </div>

                {/* Sleep: a slow drift of z's, just off the helmet's upper right */}
                {asleep && !reduce && (
                    <div aria-hidden className="pointer-events-none absolute" style={{ left: "68%", top: "8%" }}>
                        {[0, 1, 2].map((i) => (
                            <span
                                key={i}
                                data-offscreen-pause
                                className="absolute font-mono font-bold text-indigo-200/80"
                                // (not the shorthand: it would keep them from being paused out of view)
                                style={{ fontSize: 9 + i * 3, animationName: "astro-z", animationDuration: "3.6s", animationTimingFunction: "ease-out", animationDelay: `${i * 1.2}s`, animationIterationCount: "infinite" } as CSSProperties}
                            >
                                z
                            </span>
                        ))}
                    </div>
                )}
                {startled && (
                    <span aria-hidden className="pointer-events-none absolute right-[14%] top-0 font-mono text-base font-bold text-amber-300">
                        !
                    </span>
                )}
            </div>
        </div>
    );
};
