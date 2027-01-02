"use client";
import { useCallback, useRef, useState } from "react";

/** Puts text on the clipboard; false where it couldn't be done. */
export async function copyText(text: string) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // Older browsers, or clipboard permission refused
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
    }
}

/** What has just been copied, to say so for `ms`: `said(what)` once it has been. */
export function useCopied<T = true>(ms = 2000) {
    const [copied, setCopied] = useState<T | null>(null);
    const timer = useRef(0);
    const said = useCallback((what: T) => {
        setCopied(() => what);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(null), ms);
    }, [ms]);
    return [copied, said] as const;
}
