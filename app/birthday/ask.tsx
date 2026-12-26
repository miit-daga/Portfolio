"use client";
import { useState } from "react";
import { FIELD, TownField, type Town } from "./places";

// When and where somebody was born. The time can be left as it is: the stars were much
// the same all evening.

export type Asked = { date: string; time: string; town: Town };
const EVENING = "21:00";
const today = () => new Date().toISOString().slice(0, 10);

export function Ask({ busy, onAsk }: { busy: boolean; onAsk: (a: Asked) => void }) {
    const [date, setDate] = useState("");
    const [time, setTime] = useState(EVENING);
    const [town, setTown] = useState<Town | null>(null);
    const [says, setSays] = useState("");
    const go = (e: React.FormEvent) => {
        e.preventDefault();
        if (!date || date < "1900-01-01" || date > today()) return setSays("Put in the day you were born, from 1900 on.");
        if (!town) return setSays("Pick your town from the list, so I know which sky.");
        setSays("");
        onAsk({ date, time: time || EVENING, town });
    };
    return (
        <form onSubmit={go} className="max-w-sm space-y-4">
            <div className="grid grid-cols-[1.35fr_1fr] gap-3">
                <label className="text-sm text-neutral-300">
                    Your birthday
                    <input type="date" value={date} min="1900-01-01" onChange={(e) => setDate(e.target.value)} className={`${FIELD} mt-1.5 [color-scheme:dark]`} />
                </label>
                <label className="text-sm text-neutral-300">
                    Time, if known
                    <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${FIELD} mt-1.5 [color-scheme:dark]`} />
                </label>
            </div>
            <TownField town={town} onPick={setTown} />
            <button type="submit" disabled={busy} className="h-12 w-full rounded-lg bg-amber-200 text-base font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60">
                {busy ? "Winding the sky back" : "Show me that sky"}
            </button>
            <p role="status" className={`text-[13px] leading-snug ${says ? "text-amber-200" : "text-neutral-400"}`}>
                {says || "Your birthday stays in this browser: it isn't sent to me, or kept."}
            </p>
        </form>
    );
}
