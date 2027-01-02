"use client";
import { useRef, useState } from "react";
import { TownField, type Town } from "@/components/ui/town-field";
import { momentOf } from "@/lib/birthday";
import { WhenDials, type When } from "./when";

// When and where somebody was born.

export type Asked = When & { town: Town };

export function Ask({ busy, onAsk, onYear }: { busy: boolean; onAsk: (a: Asked) => void; onYear: (y: number) => void }) {
    const [when, setWhen] = useState<When | null>(null);
    const [town, setTown] = useState<Town | null>(null);
    const [says, setSays] = useState("");
    const [noTown, setNoTown] = useState(false);
    const field = useRef<HTMLInputElement>(null);
    const go = (e: React.FormEvent) => {
        e.preventDefault();
        // (by the town's own clock; this one's, till a town is picked)
        const zone = town?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (!when || momentOf(when.date, when.time, zone) > new Date()) return setSays("That day hasn't come yet.");
        setSays("");
        if (!town) {
            // (said at the box itself: under the button it was easily missed)
            setNoTown(true);
            return field.current?.focus();
        }
        onAsk({ ...when, town });
    };
    return (
        <form onSubmit={go} className="max-w-sm space-y-5">
            <WhenDials onChange={setWhen} onYear={onYear} />
            <TownField
                label="The town you were born in"
                town={town}
                onPick={(t) => {
                    setTown(t);
                    setNoTown(false);
                }}
                field={field}
                missing={noTown ? "Pick your town from the list, so I know which sky." : ""}
            />
            <button type="submit" disabled={busy} className="h-12 w-full rounded-lg bg-amber-200 text-base font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60">
                {busy ? "Winding the sky back" : "Show me that sky"}
            </button>
            <p role="status" className={`text-[13px] leading-snug ${says ? "text-amber-200" : "text-neutral-400"}`}>
                {says || "Your birthday stays in this browser: it isn't sent to me, or kept."}
            </p>
        </form>
    );
}
