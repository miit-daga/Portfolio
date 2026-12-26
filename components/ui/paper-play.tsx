"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { VisualAbstractKind } from "./visual-abstract";

// A hands-on version of each paper's idea, opened from its diagram
// (visual-abstract.tsx). Formulas and counts are the papers' own; where a demo
// needs made-up readings or leaves, it says so.

const VIOLET = "#a78bfa";
const EMERALD = "#34d399";
const AMBER = "#fbbf24";
const MUTED = "#8b8b95";
const AXIS = "rgba(255,255,255,0.22)";

const Say = ({ children }: { children: ReactNode }) => (
    <p aria-live="polite" className="mt-2 min-h-[2.6rem] text-center text-[13px] leading-snug text-neutral-200">
        {children}
    </p>
);
const Note = ({ children }: { children: ReactNode }) => <p className="mt-1.5 text-center text-[11px] leading-snug text-neutral-400">{children}</p>;
const Choice = ({ on, tone, children, ...rest }: { on?: boolean; tone?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button
        type="button"
        {...rest}
        className={cn(
            "min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 disabled:cursor-default",
            on ? "border-violet-300/70 bg-violet-500/25 text-white" : "border-white/15 bg-white/[0.04] text-neutral-200 enabled:hover:border-violet-300/50 enabled:hover:text-white",
            tone,
        )}
    >
        {children}
    </button>
);

/* ---------------------------- HemoCline: the gap ---------------------------- */
// A cumulative-link model over a score, four stages, three thresholds a gap g
// apart. The peak of a middle stage is P_max(g) = 2σ(g/2) − 1. The marked cell
// sits exactly mid-stage, where that peak is; below g = 2 ln 2 ≈ 1.39 the stage
// before it is still the likelier answer.

const sigma = (z: number) => 1 / (1 + Math.exp(-z));
const U = 40; // px per unit of score
const BASE = 98;
const TALL = 62; // px per unit of probability

function HemoPlay() {
    const [g, setG] = useState(1);
    const id = useId();
    const t = [150 - U * g, 150, 150 + U * g];
    const P = [
        (x: number) => sigma((t[0] - x) / U),
        (x: number) => sigma((t[1] - x) / U) - sigma((t[0] - x) / U),
        (x: number) => sigma((t[2] - x) / U) - sigma((t[1] - x) / U),
        (x: number) => 1 - sigma((t[2] - x) / U),
    ];
    const line = (f: (x: number) => number) => Array.from({ length: 73 }, (_, i) => `${i ? "L" : "M"}${6 + i * 4} ${(BASE - TALL * f(6 + i * 4)).toFixed(1)}`).join(" ");
    const cell = 150 - (U * g) / 2;
    const here = P.map((f) => f(cell));
    const wins = here[1] >= Math.max(here[0], here[2], here[3]);
    const max = Math.round((2 * sigma(g / 2) - 1) * 100);
    return (
        <>
            <svg viewBox="0 0 300 116" className="block h-auto w-full" aria-hidden>
                {t.map((x, i) => (
                    <line key={i} x1={x} y1={30} x2={x} y2={BASE} stroke="rgba(196,181,253,0.35)" strokeWidth={0.7} strokeDasharray="2 2" />
                ))}
                <path d={line(P[0])} fill="none" stroke={MUTED} strokeWidth={1.1} />
                <path d={line(P[3])} fill="none" stroke={MUTED} strokeWidth={1.1} />
                <path d={line(P[2])} fill="none" stroke={VIOLET} strokeOpacity={0.45} strokeWidth={1.1} />
                <path d={`${line(P[1])} L294 ${BASE} L6 ${BASE} Z`} fill={wins ? "rgba(52,211,153,0.16)" : "rgba(251,191,36,0.12)"} stroke={wins ? EMERALD : AMBER} strokeWidth={1.6} />
                <line x1={6} y1={BASE} x2={294} y2={BASE} stroke={AXIS} />
                {/* the cell, and what the model makes of it */}
                <line x1={cell} y1={22} x2={cell} y2={BASE} stroke="#e4e4e7" strokeOpacity={0.5} strokeWidth={0.7} />
                <circle cx={cell} cy={18} r={5} fill={wins ? EMERALD : AMBER} />
                <text x={cell} y={9} textAnchor="middle" fontSize="7.5" fill="#e4e4e7">a rare cell</text>
                <text x={8} y={110} fontSize="7" fill={MUTED}>earlier stage</text>
                <text x={292} y={110} textAnchor="end" fontSize="7" fill={MUTED}>mature stage</text>
                <text x={cell} y={110} textAnchor="middle" fontSize="7" fill={wins ? EMERALD : AMBER}>its own stage</text>
            </svg>
            <label htmlFor={id} className="mt-2 flex items-center gap-3 text-xs text-neutral-200">
                <span className="whitespace-nowrap">Gap {g.toFixed(1)}</span>
                <input id={id} type="range" min={0.5} max={3} step={0.1} value={g} onChange={(e) => setG(+e.target.value)} aria-valuetext={`Gap ${g.toFixed(1)}: at most ${max}% likely`} className="h-6 w-full cursor-pointer accent-violet-400" />
                <span className="whitespace-nowrap tabular-nums">at most {max}%</span>
            </label>
            <Say>{wins ? "Now the model can get it right: the rare stage is the likeliest answer for its own cell." : "The gap is too narrow. Even sitting right in its own stage, the cell gets called the one before."}</Say>
        </>
    );
}

/* ----------------------- Run-to-failure: spot the clock ---------------------- */
// The paper's clock screen: does a sensor's excursion just grow in proportion to
// how long the unit ran? The readings are made up for the game.

type Pair = { clock: 0 | 1; pts: { life: number; y: number }[][] };
const newPair = (): Pair => {
    const clock = Math.random() < 0.5 ? 0 : 1;
    const lives = Array.from({ length: 8 }, (_, i) => 0.14 + i * 0.11 + Math.random() * 0.04);
    const k = 0.7 + Math.random() * 0.25;
    const real = lives.map((life) => ({ life, y: 0.3 + Math.random() * 0.5 }));
    const tick = lives.map((life) => ({ life, y: life * k * (0.94 + Math.random() * 0.12) }));
    return { clock, pts: clock === 0 ? [tick, real] : [real, tick] };
};

function AuditPlay() {
    const [pair, setPair] = useState(newPair);
    const [pick, setPick] = useState<number | null>(null);
    const [score, setScore] = useState({ right: 0, of: 0 });
    const choose = (i: number) => {
        if (pick !== null) return;
        setPick(i);
        setScore((s) => ({ right: s.right + (i === pair.clock ? 1 : 0), of: s.of + 1 }));
    };
    return (
        <>
            <p className="px-1 pb-1 pt-1.5 text-center text-[13px] text-neutral-200">Each dot is one machine. Which sensor is only a clock?</p>
            <div className="grid grid-cols-2 gap-2">
                {pair.pts.map((pts, i) => {
                    const told = pick !== null;
                    const isClock = i === pair.clock;
                    const slope = pts.reduce((a, p) => a + p.y / p.life, 0) / pts.length;
                    const colour = told ? (isClock ? AMBER : EMERALD) : "#c4b5fd";
                    return (
                        <button
                            key={i}
                            type="button"
                            disabled={told}
                            onClick={() => choose(i)}
                            className={cn("rounded-lg border bg-black/30 p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400", told ? (isClock ? "border-amber-300/60" : "border-emerald-400/40") : "border-white/10 hover:border-violet-300/60")}
                        >
                            <svg viewBox="0 0 130 82" className="block h-auto w-full" aria-hidden>
                                <path d="M10 6 V72 H124" fill="none" stroke={AXIS} />
                                {told && isClock && <line x1={10} y1={72} x2={10 + 108} y2={72 - 62 * slope} stroke={AMBER} strokeWidth={1} strokeDasharray="3 2" />}
                                {pts.map((p, k) => (
                                    <circle key={k} cx={10 + p.life * 108} cy={72 - p.y * 62} r={3} fill={colour} />
                                ))}
                                <text x={124} y={80} textAnchor="end" fontSize="7.5" fill={MUTED}>time it ran</text>
                            </svg>
                            <span className="block pt-0.5 text-xs font-medium text-neutral-100">Sensor {i ? "B" : "A"}</span>
                        </button>
                    );
                })}
            </div>
            <Say>
                {pick === null
                    ? "Pick the one whose reading only follows how long the machine ran."
                    : `${pick === pair.clock ? "Right." : "Not that one."} Sensor ${pair.clock ? "B" : "A"} is the clock: it climbs in step with running time, so it adds nothing to simply knowing the machine's age.`}
            </Say>
            <div className="mt-1 flex items-center justify-center gap-3">
                <Choice disabled={pick === null} className="disabled:opacity-40" onClick={() => (setPair(newPair()), setPick(null))}>
                    Another pair
                </Choice>
                {score.of > 0 && <span className="text-xs tabular-nums text-neutral-300">{score.right} of {score.of} right</span>}
            </div>
            <Note>The test is the paper&apos;s; these readings are made up.</Note>
        </>
    );
}

/* --------------------------- VeriX-Anon: be the cloud ------------------------ */
// Which check catches which cheat, out of the paper's seven datasets, with the
// threshold calibrated per dataset. Trap rows are the twins.

const CLOUDS = [
    { id: "honest", label: "Do the job", caught: [0, 0, 0], say: "All three checks pass. An honest cloud is never accused: no false alarms on any dataset." },
    { id: "lazy", label: "Drop 5% of rows", caught: [0, 7, 4], say: "The hash still adds up, but some trap rows were among the ones you dropped. Caught every time." },
    { id: "dumb", label: "Fake the hash", caught: [7, 0, 6], say: "You kept every row, but a made-up hash never matches the real one. Caught every time." },
    { id: "approx", label: "Cut corners, hash honestly", caught: [0, 0, 6], say: "The clever one: valid hash, no rows missing. Only the check on how the data behaves notices, on 6 of 7." },
];
/** How one of the checks did, on so many of the seven: what it found, in words, and its colour. */
const caught = (n: number) => [`${n} of 7`, n ? "caught you" : "missed it", n === 0 ? MUTED : n === 7 ? EMERALD : AMBER];
const CHECKS = ["Hash tree", "Trap rows", "AI check"];

function VerixPlay() {
    const [i, setI] = useState<number | null>(null);
    const c = i === null ? null : CLOUDS[i];
    return (
        <>
            <p className="px-1 pb-2 pt-1.5 text-center text-[13px] text-neutral-200">You are the cloud, paid to anonymise the data. What do you do?</p>
            <div className="flex flex-wrap justify-center gap-1.5">
                {CLOUDS.map((x, k) => (
                    <Choice key={x.id} on={i === k} aria-pressed={i === k} onClick={() => setI(k)}>
                        {x.label}
                    </Choice>
                ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
                {CHECKS.map((name, k) => {
                    const n = c?.caught[k] ?? 0;
                    const [found, said, colour] = !c ? ["?", "waiting", MUTED] : c.id === "honest" ? ["pass", "nothing wrong", EMERALD] : caught(n);
                    return (
                        <div key={name} className="rounded-lg border bg-black/30 px-1.5 py-2 text-center transition-colors" style={{ borderColor: colour === MUTED ? "rgba(255,255,255,0.1)" : colour }}>
                            <p className="text-[11px] text-neutral-300">{name}</p>
                            <p className="font-display mt-0.5 text-lg font-bold tabular-nums" style={{ color: colour }}>
                                {found}
                            </p>
                            <p className="text-[11px] text-neutral-400">{said}</p>
                        </div>
                    );
                })}
            </div>
            <Say>{c ? c.say : "Three checks are waiting for your answer."}</Say>
            <Note>Datasets caught, out of the seven in the paper.</Note>
        </>
    );
}

/* ---------------------------- Patent: race the scan -------------------------- */
// Find the diseased spots on a drawn leaf, against the invention's stated
// "under 2.5 seconds".

const PLACES = [[92, 76], [118, 58], [140, 84], [150, 44], [172, 66], [188, 38], [204, 52], [110, 88], [166, 88], [134, 64]];
const LEAF = "M62 100 C 62 52, 118 16, 236 12 C 230 78, 158 108, 62 100 Z";

function PatentPlay() {
    const [spots, setSpots] = useState<number[]>([]);
    const [found, setFound] = useState<number[]>([]);
    const [took, setTook] = useState<number | null>(null);
    const start = useRef(0);
    const running = spots.length > 0 && took === null;
    const go = () => {
        const pool = PLACES.map((_, i) => i).sort(() => Math.random() - 0.5);
        const picked: number[] = [];
        for (const i of pool) if (picked.length < 3 && picked.every((j) => Math.hypot(PLACES[i][0] - PLACES[j][0], PLACES[i][1] - PLACES[j][1]) > 26)) picked.push(i);
        setSpots(picked);
        setFound([]);
        setTook(null);
        start.current = performance.now();
    };
    const hit = (i: number) => {
        if (!running || found.includes(i)) return;
        const next = [...found, i];
        setFound(next);
        if (next.length === spots.length) setTook((performance.now() - start.current) / 1000);
    };
    return (
        <>
            <svg viewBox="0 0 300 116" className="block h-auto w-full touch-manipulation" role="group" aria-label="A leaf">
                <path d={LEAF} fill="rgba(52,211,153,0.2)" stroke={EMERALD} strokeWidth={1} />
                <path d="M62 100 C 110 84, 170 52, 236 12" fill="none" stroke={EMERALD} strokeWidth={0.8} opacity={0.6} />
                {[0.25, 0.42, 0.59, 0.76].map((t) => {
                    const x = 62 + 174 * t;
                    const y = 100 - 88 * t * (0.7 + 0.3 * t);
                    return <path key={t} d={`M${x} ${y} q 14 6 26 4 M${x} ${y} q -4 -12 0 -22`} fill="none" stroke={EMERALD} strokeWidth={0.6} opacity={0.4} />;
                })}
                {spots.map((i) => {
                    const [x, y] = PLACES[i];
                    const got = found.includes(i);
                    return (
                        <g key={i}>
                            <circle cx={x} cy={y} r={3.2} fill="rgb(146,84,22)" opacity={got ? 1 : 0.62} />
                            {got && <rect x={x - 8} y={y - 8} width={16} height={16} rx={2} fill="none" stroke={AMBER} strokeWidth={1.2} />}
                            <circle cx={x} cy={y} r={12} fill="transparent" role="button" tabIndex={running && !got ? 0 : -1} aria-label="Diseased spot" className="cursor-pointer outline-none focus-visible:stroke-white" onPointerDown={() => hit(i)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), hit(i))} />
                        </g>
                    );
                })}
            </svg>
            <Say>
                {took !== null
                    ? took < 2.5
                        ? `${took.toFixed(1)} seconds. You beat its stated limit of 2.5, on one leaf. It does this for five crops.`
                        : `${took.toFixed(1)} seconds. The system takes under 2.5, and covers five crops.`
                    : running
                      ? `Tap the brown spots: ${found.length} of ${spots.length} found.`
                      : "Three brown spots will appear on the leaf. Tap them as fast as you can."}
            </Say>
            <div className="mt-1 flex justify-center">
                <Choice disabled={running} className="disabled:opacity-40" onClick={go}>
                    {took !== null ? "Again" : "Start"}
                </Choice>
            </div>
        </>
    );
}

export const PAPER_PLAY: Partial<Record<VisualAbstractKind, { cta: string; Play: () => React.ReactElement }>> = {
    audit: { cta: "Spot the clock", Play: AuditPlay },
    verix: { cta: "Try to cheat it", Play: VerixPlay },
    hemocline: { cta: "Move the gap", Play: HemoPlay },
    patent: { cta: "Race the scan", Play: PatentPlay },
};

/** Moves focus into the demo when it opens. */
export function PlayArea({ kind }: { kind: VisualAbstractKind }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => ref.current?.focus({ preventScroll: true }), []);
    const entry = PAPER_PLAY[kind];
    if (!entry) return null;
    return (
        <div ref={ref} tabIndex={-1} role="group" aria-label={entry.cta} className="outline-none">
            <entry.Play />
        </div>
    );
}
