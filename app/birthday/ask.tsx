"use client";
import { useState } from "react";
import { TownField, type Town } from "@/components/ui/town-field";
import { WhenDials, type When } from "./when";

// When and where somebody was born.

export type Asked = When & { town: Town };
const today = () => new Date().toISOString().slice(0, 10);

export function Ask({ busy, onAsk, onYear }: { busy: boolean; onAsk: (a: Asked) => void; onYear: (y: number) => void }) {
    const [when, setWhen] = useState<When | null>(null);
    const [town, setTown] = useState<Town | null>(null);
    const [says, setSays] = useState("");
    const go = (e: React.FormEvent) => {
        e.preventDefault();
        if (!when || when.date > today()) return setSays("That day hasn't come yet.");
        if (!town) return setSays("Pick your town from the list, so I know which sky.");
        setSays("");
        onAsk({ ...when, town });
    };
    return (
        <form onSubmit={go} className="max-w-sm space-y-5">
            <WhenDials onChange={setWhen} onYear={onYear} />
            <TownField label="The town you were born in" town={town} onPick={setTown} />
            <button type="submit" disabled={busy} className="h-12 w-full rounded-lg bg-amber-200 text-base font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60">
                {busy ? "Winding the sky back" : "Show me that sky"}
            </button>
            <p role="status" className={`text-[13px] leading-snug ${says ? "text-amber-200" : "text-neutral-400"}`}>
                {says || "Your birthday stays in this browser: it isn't sent to me, or kept."}
            </p>
        </form>
    );
}
