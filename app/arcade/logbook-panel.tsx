"use client";
import { useEffect, useState } from "react";
import { BADGES, PAINTS, awardPast, choosePaint, flownToday, onBadge, paintNow, paintOpen, rankFor, readBook, streakNow, type Badge, type GameId, type Paint } from "./logbook";

// The pilot's logbook on the arcade page: rank, days in a row, the badges, and
// the hangar, where the ship's colours are picked. Kept in this browser.

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
const SHEETS: { id: GameId | "all"; title: string; hue: string }[] = [
    { id: "assist", title: "Gravity Assist", hue: "167,139,250" },
    { id: "run", title: "Asteroid Run", hue: "45,212,191" },
    { id: "flight", title: "Free flight", hue: "251,191,36" },
    { id: "stack", title: "Stack the Station", hue: "251,146,60" },
    { id: "all", title: "Every game", hue: "125,211,252" },
];

/** The ship from above, in a paint's colours. */
function ShipIcon({ paint, className }: { paint: Paint; className?: string }) {
    return (
        <svg viewBox="0 0 64 64" aria-hidden className={className}>
            <path d="M32 50 L29.5 62 L34.5 62 Z" fill={hex(paint.trail)} />
            <path d="M32 22 L57 43 L57 47 L7 47 L7 43 Z" fill={hex(paint.hull)} fillOpacity="0.72" />
            <path d="M32 4 C36.5 14 38.5 26 38 40 L36.5 51 L27.5 51 L26 40 C25.5 26 27.5 14 32 4 Z" fill={hex(paint.hull)} />
            <rect x="5.5" y="37" width="3.2" height="13" rx="1" fill={hex(paint.accent)} />
            <rect x="55.3" y="37" width="3.2" height="13" rx="1" fill={hex(paint.accent)} />
            <rect x="31" y="38" width="2" height="12" rx="0.8" fill={hex(paint.accent)} />
            <ellipse cx="32" cy="25" rx="2.8" ry="6.5" fill="#0b1726" />
        </svg>
    );
}

export function Logbook() {
    const [book, setBook] = useState<ReturnType<typeof readBook> | null>(null);
    const [paint, setPaint] = useState<Paint>(PAINTS[0]);
    useEffect(() => {
        awardPast();
        setBook(readBook());
        setPaint(paintNow());
    }, []);
    // (its place is kept while it's read, so nothing below it moves)
    const n = book ? Object.keys(book.badges).length : 0;
    const { rank, next } = rankFor(n);
    const run = book ? streakNow(book) : 0;
    return (
        <section aria-labelledby="logbook" className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-12 md:px-6 lg:max-w-6xl">
            <div className="rounded-3xl border border-white/10 bg-neutral-950/70 p-6 sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
                    <div>
                        <h2 id="logbook" className="font-display text-2xl font-bold">
                            Pilot&apos;s logbook
                        </h2>
                        <p className="mt-1 text-sm text-neutral-400">Kept in this browser, across all the games.</p>
                    </div>
                    <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
                        <div>
                            <dt className="text-neutral-500">Rank</dt>
                            <dd className="mt-0.5 text-lg font-semibold text-white">{rank.name}</dd>
                            <dd className="text-xs text-neutral-500">{next ? `${next.at - n} more to ${next.name}` : "The highest there is"}</dd>
                        </div>
                        <div>
                            <dt className="text-neutral-500">Badges</dt>
                            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                                {n} <span className="text-neutral-500">of {BADGES.length}</span>
                            </dd>
                        </div>
                        <div>
                            <dt className="text-neutral-500">Days in a row</dt>
                            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-white">{run}</dd>
                            <dd className="text-xs text-neutral-500">{!book || !run ? "Play today to start" : flownToday(book) ? `Best ${book.days.best}` : "Play today to keep it"}</dd>
                        </div>
                    </dl>
                </div>

                <div className="mt-7 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">
                    {SHEETS.map((sheet) => (
                        <div key={sheet.id}>
                            <h3 className="text-sm font-semibold" style={{ color: `rgb(${sheet.hue})` }}>
                                {sheet.title}
                            </h3>
                            <ul className="mt-2 space-y-2">
                                {BADGES.filter((b) => b.game === sheet.id).map((b) => {
                                    const got = !!book?.badges[b.id];
                                    return (
                                        <li key={b.id} className="flex gap-2.5">
                                            <span aria-hidden className="mt-1 block h-3 w-3 shrink-0 rounded-full border" style={got ? { background: `rgb(${sheet.hue})`, borderColor: `rgb(${sheet.hue})` } : { borderColor: "rgba(255,255,255,0.22)" }} />
                                            <span className="min-w-0">
                                                <span className={`block text-sm leading-snug ${got ? "text-white" : "text-neutral-400"}`}>
                                                    {b.name}
                                                    <span className="sr-only">{got ? ", earned" : ", not yet"}</span>
                                                </span>
                                                <span className="block text-xs leading-snug text-neutral-500">{b.how}</span>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                    <h3 className="text-sm font-semibold text-white">Your ship&apos;s colours</h3>
                    <p className="mt-0.5 text-xs text-neutral-500">For Asteroid Run and Free flight, trail and all. Badges open more.</p>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" role="radiogroup" aria-label="Your ship's colours">
                        {PAINTS.map((p) => {
                            const open = paintOpen(p, n);
                            const on = p.id === paint.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={on}
                                    disabled={!open}
                                    onClick={() => {
                                        choosePaint(p.id);
                                        setPaint(paintNow());
                                    }}
                                    className={`rounded-xl border px-3 py-3 text-center transition-colors ${on ? "border-white/60 bg-white/[0.06]" : "border-white/10 enabled:hover:border-white/30"}`}
                                >
                                    <ShipIcon paint={p} className={`mx-auto h-12 w-12 ${open ? "" : "opacity-30 grayscale"}`} />
                                    <span className={`mt-1.5 block text-xs ${open ? "text-neutral-200" : "text-neutral-500"}`}>{p.name}</span>
                                    <span className="block text-[11px] text-neutral-500">{on ? "Flying now" : open ? "Pick" : `${p.at} badges`}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
}

/** A new badge, said at the side of whatever is open, one at a time. */
export function BadgeToast() {
    const [queue, setQueue] = useState<Badge[]>([]);
    const b = queue[0];
    useEffect(() => onBadge((x) => setQueue((q) => [...q, x])), []);
    useEffect(() => {
        if (!b) return;
        const id = window.setTimeout(() => setQueue((q) => q.slice(1)), 4200);
        return () => window.clearTimeout(id);
    }, [b]);
    return (
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center px-4 sm:inset-x-auto sm:right-6 sm:top-36">
            {b && (
                <div key={b.id} className="flex animate-[arcade-card_4.2s_ease-in-out_forwards] items-center gap-3 rounded-2xl border border-amber-300/40 bg-black/80 px-4 py-3 backdrop-blur">
                    <span aria-hidden className="block h-4 w-4 shrink-0 rounded-full bg-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.8)]" />
                    <span>
                        <span className="block text-sm font-semibold text-white">{b.name}</span>
                        <span className="block text-xs text-neutral-400">New badge · {b.how}</span>
                    </span>
                </div>
            )}
        </div>
    );
}
