import { useCallback, useEffect, useState } from "react";
import { isMonth, monthOf, pack, thin, type Line, type Point, type Sheet } from "@/lib/drawing";
import { newId } from "@/lib/light-mail";

// The sheet as the server has it (app/api/drawing), adding a line to it, and the one
// this browser drew last, which it remembers.

const MINE = "drawing-mine";
const DAY_MS = 86_400_000;
type Mine = { id: string; at: number };

export async function fetchSheet(month?: string): Promise<Sheet | null> {
    const r = await fetch(`/api/drawing${month ? `?m=${month}` : ""}`).catch(() => null);
    return r?.ok ? ((await r.json()) as Sheet) : null;
}

function readMine(): Mine | null {
    try {
        const m = JSON.parse(localStorage.getItem(MINE) ?? "null") as Partial<Mine> | null;
        return typeof m?.id === "string" && typeof m.at === "number" ? { id: m.id, at: m.at } : null;
    } catch {
        return null;
    }
}
function keepMine({ id, at }: Mine) {
    try {
        localStorage.setItem(MINE, JSON.stringify({ id, at }));
    } catch {
        // (not remembered, then)
    }
}

async function ask(method: "POST" | "DELETE", body: object): Promise<{ line?: Line; error?: string }> {
    const r = await fetch("/api/drawing", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { line?: Line; error?: string } | null;
    return d ?? { error: "It couldn't be reached. Try again?" };
}

export type Drawn = { id: string; pts: Point[] };
export const drawn = (pts: Point[]): Drawn => ({ id: newId(), pts: thin(pts) });

export function useDrawing() {
    const [sheet, setSheet] = useState<Sheet | null>(null);
    const [down, setDown] = useState(false);
    const [mine, setMine] = useState<Mine | null>(null);
    const load = useCallback(async () => {
        // (?m=2026-12 opens that month's)
        const m = new URLSearchParams(window.location.search).get("m");
        const got = await fetchSheet(isMonth(m) ? m : undefined);
        setSheet((was) => got ?? was);
        setDown(!got);
    }, []);
    useEffect(() => {
        setMine(readMine());
        void load();
    }, [load]);
    /** Adds a line; what went wrong, if it did. */
    const add = useCallback(async ({ id, pts }: Drawn, ink: number) => {
        const { line, error } = await ask("POST", { id, ink, path: pack(pts) });
        if (!line) return error ?? "It couldn't be added.";
        keepMine(line);
        setMine(line);
        // (drawn as the month turned, it's on the new sheet)
        if (sheet && monthOf(line.at) !== sheet.month) await load();
        else setSheet((s) => s && { ...s, lines: [...s.lines.filter((l) => l.id !== line.id), line] });
        return null;
    }, [sheet, load]);
    const takeOut = useCallback(async (id: string, key: string) => {
        const { error } = await ask("DELETE", { id, key, month: sheet?.month });
        if (!error) setSheet((s) => s && { ...s, lines: s.lines.filter((l) => l.id !== id) });
        return error ?? null;
    }, [sheet?.month]);
    const drewToday = !!mine && !!sheet && sheet.now - mine.at < DAY_MS;
    return { sheet, down, load, add, takeOut, mine: sheet?.lines.find((l) => l.id === mine?.id) ?? null, drewToday };
}
