"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { nextFact } from "@/lib/space-facts";

// The Moon, in the hero's top-right corner, only while the real Moon is above
// the visitor's horizon: worked out from where they are (Vercel's city-level
// location, or a guess from their timezone) and checked every minute. So some
// nights it rises late, and some days it is up in daylight, as it really is.
// Preview it at any time with ?moon=1 (or ?sky=, as for the rest of the sky).
//
//   Where     south of the equator the Moon is seen the other way up, so it
//             is turned round for visitors there
//
//   Phase     lit as it really is tonight (astronomy-engine's MoonPhase: the
//             Sun's angle round the Moon from the Earth), so a crescent is a
//             crescent
//   Wobble    its real libration over the last month, sped up to a slow loop:
//             the Moon rocks a few degrees each way, showing a little of its
//             far side at the edges
//   Minerals  hover (or drag on a touch screen) to wipe across it: the colour
//             of what the ground is made of, from Clementine's 1994 colour-
//             ratio survey (blue: titanium-rich lava plains; yellow and orange:
//             iron-rich lava; red: the old highlands), laid over the photo's
//             own light and shade. Where Clementine has no data, the plain Moon
//   Fact      click for a Moon fact, the same ones as the backdrop's Moon
//
// The maps: NASA's Scientific Visualization Studio CGI Moon Kit, from the
// Lunar Reconnaissance Orbiter's wide-angle camera, for the Moon as it looks;
// and USGS Astrogeology's Clementine UVVIS warped colour-ratio mosaic (Lucey,
// Blewett and others, 2000), for the minerals. Both public domain. (NASA's
// colour map was tried for the minerals first: its colour is too faint to
// boost into anything real.) Drawn per pixel on a small canvas, its geometry
// worked out once.

const SIZE = 140; // CSS px across
const MAP = "/moon/lroc-color-1k.jpg";
const MINERALS = "/moon/clementine-ratio-1k.jpg";
const MINERAL_STRENGTH = 0.85; // how much of Clementine's colour shows
const LOOP_MS = 26000; // one month's wobble, sped up
type Tonight = { phase: number; lit: number; wobble: { lon: number; lat: number }[] };
type Place = { lat: number; lon: number };

// Where the visitor is: Vercel's city-level location (no third party), or a
// rough guess from the timezone's offset when that is missing (localhost)
async function visitorPlace(): Promise<Place> {
    try {
        const d = await fetch("/api/visitor-location").then((r) => (r.ok ? r.json() : null));
        if (d && Number.isFinite(d.lat) && Number.isFinite(d.lon)) return { lat: d.lat, lon: d.lon };
    } catch {
        /* fall through */
    }
    return { lat: 20, lon: -new Date().getTimezoneOffset() / 4 };
}

// A preview with ?moon=1, or alongside the sky's own ?sky= preview
const forced = () => {
    if (typeof window === "undefined") return false;
    const q = new URLSearchParams(window.location.search);
    return q.has("moon") || q.has("sky");
};

// Named from how much is lit, and whether it is growing (the Sun's angle
// round the Moon under 180 degrees) or shrinking
const phaseName = (e: number, lit: number) => {
    const waxing = e < 180;
    if (lit < 0.03) return "new moon";
    if (lit > 0.97) return "full moon";
    if (lit < 0.45) return waxing ? "waxing crescent" : "waning crescent";
    if (lit <= 0.55) return waxing ? "first quarter" : "last quarter";
    return waxing ? "waxing gibbous" : "waning gibbous";
};

export function HeroMoon({ className = "" }: { className?: string }) {
    // How high the Moon stands where the visitor is, in degrees (null until known)
    const [altitude, setAltitude] = useState<number | null>(null);
    const [south, setSouth] = useState(false);
    const [preview, setPreview] = useState(false);
    const [tonight, setTonight] = useState<Tonight | null>(null);
    const [hover, setHover] = useState(false);
    const [fact, setFact] = useState<string | null>(null);
    const reduce = useReducedMotion();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wipe = useRef(0); // 0..1 across the disc: left of it, the mineral colours
    const wipeTarget = useRef(0);
    // Restarts the drawing loop when it has stopped (off screen, or still under reduced motion)
    const kick = useRef<() => void>(() => {});

    // Is the Moon up where the visitor is? Checked again every minute
    useEffect(() => {
        let alive = true;
        let id = 0;
        setPreview(forced());
        Promise.all([import("astronomy-engine"), visitorPlace()])
            .then(([A, place]) => {
                if (!alive) return;
                setSouth(place.lat < 0);
                const observer = new A.Observer(place.lat, place.lon, 0);
                const check = () => {
                    const now = new Date();
                    const eq = A.Equator(A.Body.Moon, now, observer, true, true);
                    setAltitude(A.Horizon(now, observer, eq.ra, eq.dec, "normal").altitude);
                };
                check();
                id = window.setInterval(check, 60000);
            })
            .catch(() => {});
        return () => {
            alive = false;
            window.clearInterval(id);
        };
    }, []);
    const up = preview || (altitude !== null && altitude > 0);

    // Tonight's phase and the last month's libration
    useEffect(() => {
        if (!up || tonight) return;
        let alive = true;
        import("astronomy-engine")
            .then((A) => {
                if (!alive) return;
                const now = new Date();
                const wobble = Array.from({ length: 60 }, (_, k) => {
                    const l = A.Libration(new Date(now.getTime() - (59 - k) * 0.5 * 86400000));
                    return { lon: l.elon, lat: l.elat };
                });
                setTonight({ phase: A.MoonPhase(now), lit: A.Illumination(A.Body.Moon, now).phase_fraction, wobble });
            })
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, [up, tonight]);

    // Draw: the map on a sphere, lit by tonight's Sun, wobbling
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!up || !tonight || !canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const N = Math.round(SIZE * dpr);
        canvas.width = N;
        canvas.height = N;
        let timer = 0;
        let alive = true;
        let visible = true;
        let running = false;
        let io: IntersectionObserver | null = null;

        // Both maps' pixels, read once (they are the same size and layout)
        const pixels = (src: string) =>
            new Promise<ImageData>((ok, fail) => {
                const im = new Image();
                im.onload = () => {
                    const c = document.createElement("canvas");
                    c.width = im.naturalWidth;
                    c.height = im.naturalHeight;
                    const x = c.getContext("2d");
                    if (!x) return fail();
                    x.drawImage(im, 0, 0);
                    ok(x.getImageData(0, 0, c.width, c.height));
                };
                im.onerror = fail;
                im.src = src;
            });
        Promise.all([pixels(MAP), pixels(MINERALS)]).then(([base, mineral]) => {
            if (!alive) return;
            const tw = base.width;
            const th = base.height;
            const tex = base.data;
            const min = mineral.data;
            const mw = mineral.width;
            const mh = mineral.height;

            // Each pixel's place on the sphere, worked out once
            const R = N / 2 - 1;
            const cells: { i: number; nx: number; ny: number; nz: number; lon: number; lat: number; edge: number }[] = [];
            for (let y = 0; y < N; y++)
                for (let x = 0; x < N; x++) {
                    const px = (x + 0.5 - N / 2) / R;
                    const py = (N / 2 - y - 0.5) / R;
                    const rr = px * px + py * py;
                    if (rr > 1.0) continue;
                    const nz = Math.sqrt(1 - rr);
                    cells.push({ i: (y * N + x) * 4, nx: px, ny: py, nz, lon: Math.atan2(px, nz), lat: Math.asin(py), edge: Math.min(1, (1 - Math.sqrt(rr)) * R) });
                }
            const out = ctx.createImageData(N, N);
            const o = out.data;

            // The Sun's direction as seen from here: behind the Moon when new,
            // behind us when full, off to the right while it waxes
            const e = (tonight.phase * Math.PI) / 180;
            const L = [Math.sin(e), 0, -Math.cos(e)];
            const DEG = Math.PI / 180;

            const draw = (now: number) => {
                // the wobble: tonight's when still, else the month looping
                const w = tonight.wobble;
                let lonOff = w[w.length - 1].lon;
                let latOff = w[w.length - 1].lat;
                if (!reduce) {
                    const f = ((now % LOOP_MS) / LOOP_MS) * (w.length - 1);
                    const k = Math.floor(f);
                    const t = f - k;
                    const a = w[k];
                    const b = w[Math.min(k + 1, w.length - 1)];
                    lonOff = a.lon + (b.lon - a.lon) * t;
                    latOff = a.lat + (b.lat - a.lat) * t;
                }
                // the wipe eases toward the pointer
                wipe.current += (wipeTarget.current - wipe.current) * (reduce ? 1 : 0.18);
                const wipeX = wipe.current * N;

                for (const c of cells) {
                    const lon = c.lon + lonOff * DEG;
                    const lat = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, c.lat + latOff * DEG));
                    const u = Math.floor((((lon / (2 * Math.PI) + 0.5) % 1) + 1) % 1 * (tw - 1));
                    const v = Math.floor((0.5 - lat / Math.PI) * (th - 1));
                    const ti = (v * tw + u) * 4;
                    let r = tex[ti];
                    let g = tex[ti + 1];
                    let b = tex[ti + 2];
                    // left of the wipe: Clementine's colour, on the photo's own brightness
                    if ((c.i / 4) % N < wipeX) {
                        const mu = Math.floor((u / (tw - 1)) * (mw - 1));
                        const mv = Math.floor((v / (th - 1)) * (mh - 1));
                        const mi = (mv * mw + mu) * 4;
                        const cr = min[mi];
                        const cg = min[mi + 1];
                        const cb = min[mi + 2];
                        const cY = 0.299 * cr + 0.587 * cg + 0.114 * cb;
                        // (dark there: a gap in Clementine's data, so the plain Moon shows)
                        if (cY > 24) {
                            const Y = 0.299 * r + 0.587 * g + 0.114 * b;
                            const k = (Y * 1.15) / cY;
                            r = Y + (cr * k - Y) * MINERAL_STRENGTH;
                            g = Y + (cg * k - Y) * MINERAL_STRENGTH;
                            b = Y + (cb * k - Y) * MINERAL_STRENGTH;
                        }
                    }
                    // sunlit side, a soft terminator, and faint earthshine on the dark side
                    const d = c.nx * L[0] + c.ny * L[1] + c.nz * L[2];
                    const day = Math.max(0, Math.min(1, (d + 0.04) / 0.1));
                    const light = day * (0.62 + 0.5 * Math.max(0, d)) + (1 - day) * 0.045;
                    o[c.i] = Math.max(0, Math.min(255, r * light));
                    o[c.i + 1] = Math.max(0, Math.min(255, g * light));
                    o[c.i + 2] = Math.max(0, Math.min(255, b * light));
                    o[c.i + 3] = Math.round(255 * c.edge);
                }
                ctx.putImageData(out, 0, 0);
                // the wipe's edge, while it shows
                if (wipe.current > 0.01 && wipe.current < 0.99) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(N / 2, N / 2, R, 0, Math.PI * 2);
                    ctx.clip();
                    ctx.fillStyle = "rgba(255,255,255,0.55)";
                    ctx.fillRect(wipeX - dpr * 0.5, 0, dpr, N);
                    ctx.restore();
                }
            };

            // ~30 frames a second is plenty; nothing while off screen, and under
            // reduced motion only while the wipe is still moving
            const loop = (now: number) => {
                if (!alive) return void (running = false);
                draw(now);
                const moving = Math.abs(wipeTarget.current - wipe.current) > 0.002;
                if (visible && (!reduce || moving)) timer = window.setTimeout(() => requestAnimationFrame(loop), 33);
                else running = false;
            };
            const start = () => {
                if (running || !alive) return;
                running = true;
                requestAnimationFrame(loop);
            };
            kick.current = start;
            io = new IntersectionObserver(([en]) => {
                visible = en.isIntersecting;
                if (visible) start();
            });
            io.observe(canvas);
            start();
        }).catch(() => {});
        return () => {
            alive = false;
            window.clearTimeout(timer);
            io?.disconnect();
            kick.current = () => {};
        };
    }, [up, tonight, reduce]);

    const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        // (turned round in the south, so the wipe still follows the pointer)
        wipeTarget.current = south ? 1 - x : x;
        kick.current();
    };

    if (!up) return null;
    const pct = tonight ? Math.round(tonight.lit * 100) : null;

    return (
        // Above the hero's content layer (z-50): the portrait leans toward the
        // cursor, and its box would otherwise take the hover from the Moon
        <div className={`pointer-events-auto absolute z-[55] hidden flex-col items-center lg:flex ${className}`}>
            <AnimatePresence>
                {tonight && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.6, ease: "easeOut" }} className="relative flex flex-col items-center">
                        {/* a soft halo, as moonlight scatters */}
                        <div className="pointer-events-none absolute left-1/2 top-[70px] h-[220px] w-[220px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-200/[0.06] blur-2xl" />
                        <canvas
                            ref={canvasRef}
                            style={{ width: SIZE, height: SIZE, touchAction: "none", transform: south ? "rotate(180deg)" : undefined }}
                            className="relative cursor-crosshair"
                            role="img"
                            aria-label={`The Moon now, ${pct}% lit, ${phaseName(tonight.phase, tonight.lit)}. Hover across it to see its mineral colours; click for a fact`}
                            onPointerEnter={() => setHover(true)}
                            onPointerMove={onMove}
                            onPointerLeave={() => {
                                setHover(false);
                                wipeTarget.current = 0;
                                kick.current();
                            }}
                            onClick={() => {
                                setFact(nextFact("Moon"));
                                window.setTimeout(() => setFact(null), 7000);
                            }}
                        />
                        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-400">the moon now</p>
                        <p className="font-mono text-[10px] tracking-[0.12em] text-neutral-400">
                            {pct}% lit · {phaseName(tonight.phase, tonight.lit)}
                        </p>
                        {/* how it works, in a line */}
                        <p className="mt-1 text-center font-mono text-[9px] leading-snug tracking-[0.06em] text-neutral-500">
                            {altitude !== null && altitude > 0 ? `${Math.round(altitude)}° up where you are` : "a preview"}
                            <br />
                            shown only while it&apos;s up
                        </p>
                        <AnimatePresence>
                            {(hover || fact) && (
                                <motion.p
                                    key={fact ?? "minerals"}
                                    initial={{ opacity: 0, y: -4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    className="absolute right-full top-10 mr-4 w-[210px] rounded-lg border border-white/10 bg-black/80 px-2.5 py-1.5 text-left font-mono text-[10px] leading-snug text-neutral-300 backdrop-blur-sm"
                                >
                                    {fact ?? (
                                        <>
                                            what the ground is made of: <span className="text-sky-300">blue</span>, titanium-rich lava plains · <span className="text-amber-300">yellow-orange</span>, iron-rich lava · <span className="text-rose-400">red</span>, the old highlands
                                            <span className="mt-1 block text-neutral-500">maps: NASA LRO · USGS Clementine colour ratios</span>
                                        </>
                                    )}
                                </motion.p>
                            )}
                        </AnimatePresence>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
