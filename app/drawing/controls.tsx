"use client";
import { useState } from "react";
import { framedAt, inksOf, monthOf, sayMonth, type Line, type Sheet } from "@/lib/drawing";
import { lasting } from "@/lib/light-mail";

// What's said beside the paper, and what can be pressed there.

export const MAIN = "rounded-lg bg-amber-100 px-5 py-3 font-semibold text-black transition-colors hover:bg-white disabled:opacity-50";
export const OTHER = "rounded-lg border border-white/25 bg-black/20 px-5 py-3 font-medium text-white transition-colors hover:border-white/60 disabled:opacity-40";
const NOW_MS = 60_000;

const lines = (n: number) => `${n} ${n === 1 ? "line" : "lines"}`;

/** Whose a line is: where they were, and how long ago. */
function whose(l: Line, sheet: Sheet, mine: boolean) {
    const ago = sheet.now - l.at;
    const when = ago < NOW_MS ? "just now" : `${lasting(ago)} ago`;
    const nth = sheet.lines.findIndex((x) => x.id === l.id) + 1;
    return `Line ${nth}, drawn ${when}${mine ? " by you" : ""}${l.from ? `, in ${l.from}` : ""}.`;
}

export function Said({ sheet, picked, mine }: { sheet: Sheet; picked: Line | null; mine: Line | null }) {
    if (picked) return <>{whose(picked, sheet, picked.id === mine?.id)}</>;
    if (sheet.month < monthOf(sheet.now)) return <>{sayMonth(sheet.month)}, finished: {lines(sheet.lines.length)}.</>;
    const left = `It's framed in ${lasting(framedAt(sheet.month) - sheet.now)}.`;
    if (!sheet.lines.length) return <>{sayMonth(sheet.month)}&apos;s sheet is still blank. The first line is yours to draw.</>;
    return <>{sayMonth(sheet.month)} has {lines(sheet.lines.length)} so far. {left}</>;
}

/** The month's four inks. */
export function Inks({ month, ink, onInk }: { month: string; ink: number; onInk: (i: number) => void }) {
    return (
        <fieldset>
            <legend className="text-sm text-neutral-300">This month&apos;s inks</legend>
            <div className="mt-2 flex flex-wrap gap-2">
                {inksOf(month).map(({ name, hex }, i) => (
                    <label key={hex} className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-black/20 py-2 pl-2.5 pr-3 text-sm has-[:checked]:border-amber-100 has-[:checked]:bg-white/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white">
                        <input type="radio" name="ink" className="sr-only" checked={ink === i} onChange={() => onInk(i)} />
                        <span aria-hidden className="h-4 w-4 rounded-full ring-1 ring-white/40" style={{ background: hex }} />
                        {name}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

/** For the site's owner (/drawing?remove): takes the line that's been pressed off the paper. */
export function TakeOut({ line, onTakeOut }: { line: Line | null; onTakeOut: (id: string, key: string) => Promise<string | null> }) {
    const [key, setKey] = useState("");
    const [said, setSaid] = useState("");
    return (
        <form
            className="space-y-3 rounded-lg border border-white/20 bg-black/30 p-4"
            onSubmit={(e) => {
                e.preventDefault();
                if (line) void onTakeOut(line.id, key).then((wrong) => setSaid(wrong ?? "It's off the paper."));
            }}
        >
            <label className="block text-sm text-neutral-200">
                The admin key
                <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} className="mt-1.5 block w-full rounded-md border border-white/25 bg-black/40 px-3 py-2 text-base text-white" />
            </label>
            <button type="submit" disabled={!line || !key} className={OTHER}>{line ? "Take this line off" : "Press a line first"}</button>
            <p role="status" className="text-sm text-neutral-300">{said}</p>
        </form>
    );
}
