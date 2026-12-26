"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { daysIn } from "@/lib/birthday";
import { Wheel } from "./wheel";

// The day somebody was born, on three dials, and the time on two more for those who know it.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const HOURS = Array.from({ length: 24 }, (_, h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`);
const MINUTES = Array.from({ length: 60 }, (_, m) => String(m).padStart(2, "0"));
const FIRST = 1900;
const START = { d: 1, m: 1, y: 2000 };
const EVENING = { h: 21, min: 0 };
const two = (n: number) => String(n).padStart(2, "0");

export type When = { date: string; time: string };

export function WhenDials({ onChange, onYear }: { onChange: (w: When) => void; onYear: (y: number) => void }) {
    const [{ d, m, y }, setDay] = useState(START);
    const [clock, setClock] = useState<typeof EVENING | null>(null);
    const years = useMemo(() => Array.from({ length: new Date().getFullYear() - FIRST + 1 }, (_, i) => String(FIRST + i)), []);
    const most = daysIn(y, m);
    const days = useMemo(() => Array.from({ length: most }, (_, i) => String(i + 1)), [most]);
    const day = Math.min(d, most);
    const { h, min } = clock ?? EVENING;
    useEffect(() => onChange({ date: `${y}-${two(m)}-${two(day)}`, time: `${two(h)}:${two(min)}` }), [y, m, day, h, min, onChange]);
    useEffect(() => onYear(y), [y, onYear]);
    const turnDay = useCallback((i: number) => setDay((w) => ({ ...w, d: i + 1 })), []);
    const turnMonth = useCallback((i: number) => setDay((w) => ({ ...w, m: i + 1 })), []);
    const turnYear = useCallback((i: number) => setDay((w) => ({ ...w, y: FIRST + i })), []);
    const turnHour = useCallback((i: number) => setClock((c) => ({ ...(c ?? EVENING), h: i })), []);
    const turnMinute = useCallback((i: number) => setClock((c) => ({ ...(c ?? EVENING), min: i })), []);
    return (
        <fieldset>
            <legend className="text-sm text-neutral-300">The day you were born</legend>
            <div className="mt-1.5 rounded-xl border border-white/15 bg-black/55 px-2 pb-2 pt-3">
                <div className="grid grid-cols-[1fr_1.9fr_1.25fr]">
                    <Wheel label="Day" readings={days} at={day - 1} onTurn={turnDay} />
                    <Wheel label="Month" readings={MONTHS} at={m - 1} onTurn={turnMonth} />
                    <Wheel label="Year" readings={years} at={y - FIRST} onTurn={turnYear} />
                </div>
                {clock && (
                    <div className="mx-auto mt-1 grid max-w-[13rem] grid-cols-2 border-t border-white/10 pt-3">
                        <Wheel label="Hour" readings={HOURS} at={clock.h} onTurn={turnHour} />
                        <Wheel label="Minute" readings={MINUTES} at={clock.min} onTurn={turnMinute} />
                    </div>
                )}
            </div>
            <button type="button" onClick={() => setClock(clock ? null : EVENING)} className="mt-2 rounded-sm text-sm text-amber-100 underline decoration-amber-200/40 underline-offset-4 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200">
                {clock ? "I don't know the time" : "I know the time, too"}
            </button>
            {!clock && <span className="ml-2 text-[13px] text-neutral-500">Otherwise it&apos;s 9 in the evening.</span>}
        </fieldset>
    );
}
