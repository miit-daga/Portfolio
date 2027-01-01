import { useEffect, useState } from "react";

// A row you can pick with the arrows and Enter, or tap (a disk's program, the jump menu)
export function useSelection(count: number, onPick: (i: number) => void) {
    const [sel, setSel] = useState(0);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!count) return;
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((i) => (i + 1) % count);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((i) => (i - 1 + count) % count);
            } else if (e.key === "Enter") {
                e.preventDefault();
                onPick(sel);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [count, sel, onPick]);
    return [sel, setSel] as const;
}
