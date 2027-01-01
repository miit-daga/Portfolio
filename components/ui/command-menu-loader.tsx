"use client";
import { useEffect, useState, type ComponentType } from "react";

// The command palette (cmdk + Radix dialog, ~64 KB) is only ever opened with
// Cmd/Ctrl+K, so it stays out of the first download. Its chunk is fetched a few
// seconds after the page has loaded (or as soon as Cmd or Ctrl goes down), and
// the first Cmd+K mounts it already open; from then on it listens for the
// shortcut itself. Phones and tablets, with no such keys, don't fetch it ahead.
// A fetch that fails (offline, say) leaves the page as it is: not next/dynamic,
// which would throw it at the whole page.
const load = () => import("./command-menu").then((m) => m.CommandMenu);
const warm = () => void load().catch(() => {});
const WARM_AFTER = 3000;

export function CommandMenuLoader() {
    const [Menu, setMenu] = useState<ComponentType | null>(null);

    useEffect(() => {
        if (Menu) return;
        const onKey = (e: KeyboardEvent) => {
            // (the modifier comes down just before the K: a head start)
            if (e.key === "Meta" || e.key === "Control") warm();
            if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                load().then((m) => setMenu(() => m)).catch(() => {});
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [Menu]);

    // Warm the chunk so the first Cmd+K opens without a wait
    useEffect(() => {
        if (document.documentElement.hasAttribute("data-phone") || window.matchMedia("(pointer: coarse)").matches) return;
        const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
        let timer = 0;
        const soon = () => {
            timer = window.setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(warm) : warm()), WARM_AFTER);
        };
        if (document.readyState === "complete") soon();
        else window.addEventListener("load", soon, { once: true });
        return () => {
            window.removeEventListener("load", soon);
            window.clearTimeout(timer);
        };
    }, []);

    return Menu ? <Menu /> : null;
}
