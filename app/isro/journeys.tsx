"use client";
import { useEffect, useRef, useState } from "react";
import { whenHeadedFor } from "./headed-for";
import { MISSIONS, type Mission, type Scene } from "./missions";
import { BIG_SUN, BIG_WORLD, CROSSING, LOW_LIFT } from "./replay-ways";
import type { Label, Rect } from "./replay-scene";

// ISRO's journeys, replayed to scale (for app/isro): Chandrayaan-3 to the
// Moon, Mangalyaan to Mars, Aditya-L1 to the Sun–Earth L1 point (./missions.ts).
// Every orbit is drawn at its true size and shape, and the craft moves round it as
// Kepler says, slow at the far end and fast at the near one (sped up: each loop takes
// seconds, whatever its real period). What's simplified: the orbits' orientation
// (each points its far end to the right), and the shape of Aditya-L1's halo orbit.
// Two views of it, ./replay-scene.ts: the whole orbit, and from beside the craft.

// the smaller view, at the top right (as the button over it is placed)
const [SHARE, TALL, EDGE] = [0.38, 0.4, 12];
const INSET = { right: EDGE, top: EDGE, width: `${SHARE * 100}%`, height: `${TALL * 100}%` };
const SCALES = [100, 500, 1000, 5000, 10_000, 50_000, 100_000, 500_000];
const FONT = "500 12px Outfit, system-ui, sans-serif";

type Live = { mission: Mission; si: number; scene: Scene; view: number; fade: number; t0: number; close: boolean };
type Painted = { names: Label[]; px: number; now: { done?: number }; tall: number };

/** The view glides between sizes within a scene; a new scene fades in. */
function glide(L: Live) {
    const st = L.mission.steps[L.si];
    if (st.scene === L.scene) {
        L.fade = Math.min(1, L.fade + 0.06);
        L.view = Math.exp(Math.log(L.view) + (Math.log(st.view) - Math.log(L.view)) * 0.08);
        return;
    }
    L.fade = Math.max(0, L.fade - 0.08);
    if (L.fade > 0) return;
    L.scene = st.scene;
    L.view = st.view;
}

/** A line of words, folded to fit a narrow panel. */
function fold(g: CanvasRenderingContext2D, text: string, wide: number) {
    const rows = [""];
    for (const word of text.split(" ")) {
        const row = `${rows[rows.length - 1]} ${word}`.trim();
        if (g.measureText(row).width <= wide) rows[rows.length - 1] = row;
        else rows.push(word);
    }
    return rows;
}

/** What's written over the far view: names, the scale, and what isn't as it is. */
function write(g: CanvasRenderingContext2D, L: Live, r: Rect, { names, px, now, tall }: Painted) {
    const st = L.mission.steps[L.si];
    const small = L.close;
    g.save();
    g.beginPath();
    g.rect(r.x, r.y, r.w, r.h);
    g.clip();
    g.shadowColor = "#000";
    g.shadowBlur = 5;
    g.font = FONT;
    const say = (text: string, x: number, y: number, colour = "rgba(203,213,225,0.9)", align: CanvasTextAlign = "left") => {
        g.fillStyle = colour;
        g.textAlign = align;
        g.fillText(text, x, y);
    };
    for (const n of names) if (!small || n.text.length < 10) say(n.text, n.x + (n.dx ?? 0), n.y + (n.dy ?? 0), n.colour, n.align);
    if (small) return g.restore();
    const lines: string[] = [];
    if (L.scene === "sun") {
        const days = Math.round((now.done ?? 0) * CROSSING);
        const date = new Date(Date.UTC(2013, 11, 1) + days * 86_400_000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
        lines.push(days < CROSSING ? `Day ${days} of ${CROSSING} since the last burn · ${date}` : `Day ${CROSSING} · ${date}: arrived at Mars`, `The Sun is drawn ${BIG_SUN} times its size, the planets ${BIG_WORLD}`);
    }
    if (L.scene === "l1") lines.push(st.kind === "halo" ? "Once round every 178 days (the loop is schematic)" : `Day ${Math.round((now.done ?? 0) * 109)} of the crossing`, "The Sun is 150 million km to the left; the ring is the Moon's orbit");
    if (L.scene === "earth") lines.push(`The low point is drawn ${LOW_LIFT} times higher, so the orbit clears the Earth`);
    if (tall > 1) lines.push(`Heights over the Moon are drawn ${tall} times taller, so these low orbits show`);
    const rows = lines.flatMap((text) => fold(g, text, r.w - 32));
    rows.forEach((text, i) => say(text, r.x + 16, r.y + r.h - 44 - (rows.length - 1 - i) * 17));
    if (L.scene !== "sun") {
        const km = SCALES.find((v) => v * px > 70) ?? SCALES[SCALES.length - 1];
        g.strokeStyle = "rgba(203,213,225,0.7)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(r.x + 16, r.y + r.h - 16.5);
        g.lineTo(r.x + 16 + km * px, r.y + r.h - 16.5);
        g.stroke();
        say(`${km.toLocaleString("en-US")} km`, r.x + 16, r.y + r.h - 23);
    }
    g.restore();
}

/** Draws both views while they're on screen. Returns how to stop. */
function run(canvas: HTMLCanvasElement, over: HTMLCanvasElement, live: { current: Live }) {
    let gone = false;
    let raf = 0;
    let onScreen = false;
    let replay: ReturnType<typeof import("./replay-scene").buildReplay> | null = null;
    let [w, h] = [0, 0];
    const g = over.getContext("2d")!;
    const draw = () => {
        raf = 0;
        if (gone || !onScreen || !replay) return;
        raf = requestAnimationFrame(draw);
        if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
            [w, h] = [canvas.clientWidth, canvas.clientHeight];
            replay.resize(w, h);
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            [over.width, over.height] = [w * dpr, h * dpr];
            g.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        const L = live.current;
        glide(L);
        const [all, inset]: Rect[] = [
            { x: 0, y: 0, w, h },
            { x: Math.round(w - EDGE - w * SHARE), y: EDGE, w: Math.round(w * SHARE), h: Math.round(h * TALL) },
        ];
        const [far, near] = L.close ? [inset, all] : [all, inset];
        const painted = replay.draw({ ...L, t: (performance.now() - L.t0) / 1000 }, { w, h }, far, near);
        canvas.style.opacity = over.style.opacity = String(L.fade);
        g.clearRect(0, 0, w, h);
        if (painted) write(g, L, far, painted);
    };
    const wake = () => {
        if (!raf) raf = requestAnimationFrame(draw);
    };
    // its code and pictures come within a screen or so, once the globe is in or the visitor has set off
    const near = new IntersectionObserver(
        ([e]) => {
            if (!e.isIntersecting) return;
            near.disconnect();
            import("./replay-scene")
                .then(({ buildReplay }) => {
                    if (gone) return;
                    replay = buildReplay(canvas, wake);
                    wake();
                })
                .catch(() => {}); // (no WebGL here: the words still tell it)
        },
        { rootMargin: "1000px 0px" },
    );
    const waiting = whenHeadedFor(canvas, () => near.observe(canvas), { pause: 1000 });
    const io = new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        if (onScreen) wake();
    });
    io.observe(canvas);
    return () => {
        gone = true;
        cancelAnimationFrame(raf);
        io.disconnect();
        waiting();
        near.disconnect();
        replay?.dispose();
    };
}

export function Journeys() {
    const [mi, setMi] = useState(0);
    const [si, setSi] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [close, setClose] = useState(false);
    const canvas = useRef<HTMLCanvasElement>(null);
    const over = useRef<HTMLCanvasElement>(null);
    const mission = MISSIONS[mi];
    const step = mission.steps[si];
    const live = useRef<Live>({ mission, si, view: step.view, scene: step.scene, fade: 1, t0: performance.now(), close });
    live.current.mission = mission;
    live.current.si = si;
    live.current.close = close;

    // a new step: the craft starts its loop afresh (and a landing is worth seeing large)
    useEffect(() => {
        live.current.t0 = performance.now();
        if (step.kind === "land") setClose(true);
        if (step.kind === "launch") setClose(false);
    }, [mi, si, step.kind]);

    // playing: the next step every few seconds
    useEffect(() => {
        if (!playing) return;
        const long = step.kind === "cruise" ? 15000 : step.kind === "land" ? 28000 : 7500;
        const id = window.setTimeout(() => {
            if (si < mission.steps.length - 1) setSi(si + 1);
            else setPlaying(false);
        }, long);
        return () => window.clearTimeout(id);
    }, [playing, si, mission, step.kind]);

    useEffect(() => (canvas.current && over.current ? run(canvas.current, over.current, live) : undefined), []);

    const pick = (i: number) => {
        setMi(i);
        setSi(0);
        setPlaying(false);
    };

    return (
        <div>
            <div className="flex flex-wrap gap-2">
                {MISSIONS.map((m, i) => (
                    <button key={m.id} type="button" onClick={() => pick(i)} className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${i === mi ? "border-amber-300/60 bg-amber-300/10 text-amber-100" : "border-white/15 text-neutral-400 hover:border-white/30 hover:text-white"}`}>
                        {m.name}
                    </button>
                ))}
            </div>
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-neutral-300 md:text-base">{mission.summary}</p>

            <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_340px]">
                <div className="relative h-[62vh] min-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-black md:h-[560px]">
                    <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-label={`${mission.name}'s journey: its orbit, drawn to scale, and the view from beside it`} role="img" />
                    <canvas ref={over} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
                    {/* the smaller view is a button: it changes places with the larger */}
                    <button type="button" onClick={() => setClose(!close)} style={INSET} className="absolute rounded border border-white/25 transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
                        <span className="absolute bottom-2 left-2.5 text-xs font-medium text-white [text-shadow:0_1px_6px_#000]">{close ? "The whole orbit" : "Beside it"}</span>
                        <span className="sr-only">: show it larger</span>
                    </button>
                </div>
                <div className="flex flex-col rounded-2xl border border-white/10 bg-neutral-950/70 p-5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-300/90">
                        {step.date} IST · {si + 1} of {mission.steps.length}
                    </p>
                    <h3 className="font-display mt-1 text-xl font-bold">{step.title}</h3>
                    {step.orbit && step.kind !== "land" && step.kind !== "separate" && (
                        <p className="mt-1 font-mono text-xs text-teal-200/90">
                            {step.farOnly ? `far end ${step.orbit[1].toLocaleString("en-US")} km` : `${step.orbit[0].toLocaleString("en-US")} × ${step.orbit[1].toLocaleString("en-US")} km`} {step.scene === "moon" ? "above the Moon" : step.scene === "mars" ? "above Mars" : "above the Earth"}
                        </p>
                    )}
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-neutral-300">{step.text}</p>
                    <div className="mt-4 flex items-center gap-2">
                        <button type="button" onClick={() => (setPlaying(false), setSi(Math.max(0, si - 1)))} disabled={si === 0} aria-label="Previous step" className="rounded-full border border-white/15 px-3 py-1.5 text-sm text-neutral-300 hover:border-white/30 disabled:opacity-30">
                            ←
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (!playing && si === mission.steps.length - 1) setSi(0);
                                setPlaying(!playing);
                            }}
                            className="flex-1 rounded-full bg-amber-300 px-4 py-1.5 text-sm font-semibold text-neutral-950 hover:bg-amber-200"
                        >
                            {playing ? "Pause" : si === mission.steps.length - 1 ? "Replay the journey" : "Play the journey"}
                        </button>
                        <button type="button" onClick={() => (setPlaying(false), setSi(Math.min(mission.steps.length - 1, si + 1)))} disabled={si === mission.steps.length - 1} aria-label="Next step" className="rounded-full border border-white/15 px-3 py-1.5 text-sm text-neutral-300 hover:border-white/30 disabled:opacity-30">
                            →
                        </button>
                    </div>
                </div>
            </div>

            {/* every step, to jump to */}
            <ol className="mt-4 flex flex-wrap gap-1.5">
                {mission.steps.map((s, i) => (
                    <li key={i}>
                        <button type="button" onClick={() => (setPlaying(false), setSi(i))} title={`${s.date}: ${s.title}`} className={`rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors ${i === si ? "border-teal-300/60 bg-teal-300/10 text-teal-100" : i < si ? "border-white/10 text-neutral-400" : "border-white/5 text-neutral-600 hover:text-neutral-300"}`}>
                            {s.title}
                        </button>
                    </li>
                ))}
            </ol>
            <p className="mt-3 text-[11px] leading-snug text-neutral-500">
                Orbits drawn to scale (their low points lifted where it says so) from each mission&apos;s published figures (ISRO&apos;s updates, as compiled on Wikipedia); dates and times in IST. Each orbit&apos;s far end is turned to face the right, and loops are sped up to seconds. Maps: NASA.
            </p>
        </div>
    );
}
