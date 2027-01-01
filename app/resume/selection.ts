import { useEffect, useState } from "react";

const CONTROLS = "a[href],button,input,textarea,select";

// A row you can pick with the arrows and Enter, or tap (a disk's program, the jump menu).
// `theirs` says whether Enter belongs to the control that has the focus instead;
// `covered`, whether something lies over the list, so Enter is not for it
export function useSelection(count: number, onPick: (i: number) => void, theirs: (control: Element) => boolean, covered = false) {
    const [sel, setSel] = useState(0);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!count) return;
            const control = e.target instanceof Element ? e.target.closest(CONTROLS) : null;
            if (e.key === "ArrowDown") {
                e.preventDefault();
                // (the arrows choose a row, so the next Enter is for that row)
                if (control && theirs(control)) (control as HTMLElement).blur();
                setSel((i) => (i + 1) % count);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (control && theirs(control)) (control as HTMLElement).blur();
                setSel((i) => (i - 1 + count) % count);
            } else if (e.key === "Enter" && !covered && !(control && theirs(control))) {
                e.preventDefault();
                onPick(sel);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [count, sel, onPick, theirs, covered]);
    return [sel, setSel] as const;
}
