"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hasArrived, type Destination, type Inbox, type Mail } from "@/lib/light-mail";

// The messages: asked for every so often, and again the moment one arrives, for its
// words. The visitor's own are remembered in this browser, words and all, so they can
// be followed later; a link's (?m=) is asked for by name.

const EVERY_MS = 30_000;
const MINE = "light-mail";
const MOST = 20;

function readMine(): Mail[] {
    try {
        const kept = JSON.parse(localStorage.getItem(MINE) || "[]");
        return Array.isArray(kept) ? kept.filter((m) => typeof m?.id === "string" && Number.isFinite(m.at) && Number.isFinite(m.arrives)) : [];
    } catch {
        return [];
    }
}

export function useInbox(linked: string | null) {
    const [box, setBox] = useState<Inbox | null>(null);
    const [mine, setMine] = useState<Mail[]>([]);
    const [down, setDown] = useState(false);
    const ahead = useRef(0); // the server's clock, less this one
    const clock = useCallback(() => Date.now() + ahead.current, []);

    const look = useCallback(async () => {
        try {
            const r = await fetch(`/api/light-mail${linked ? `?m=${encodeURIComponent(linked)}` : ""}`, { cache: "no-store" });
            if (!r.ok) throw new Error(String(r.status));
            const d = (await r.json()) as Inbox;
            ahead.current = d.now - Date.now();
            setBox(d);
            setDown(false);
        } catch {
            setDown(true);
        }
    }, [linked]);

    useEffect(() => {
        setMine(readMine());
        look();
        const id = window.setInterval(() => !document.hidden && look(), EVERY_MS);
        return () => window.clearInterval(id);
    }, [look]);

    // (the next arrival: its words come only then)
    useEffect(() => {
        const next = Math.min(...(box?.travelling ?? []).filter((m) => !hasArrived(m, clock())).map((m) => m.arrives - clock()));
        if (!Number.isFinite(next) || next > EVERY_MS * 2) return;
        const id = window.setTimeout(look, next + 250);
        return () => window.clearTimeout(id);
    }, [box, clock, look]);

    const send = useCallback(async (mail: { text: string; name: string; to: Destination }): Promise<Mail | string> => {
        try {
            const r = await fetch("/api/light-mail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mail) });
            const d = (await r.json()) as { mail?: Mail; error?: string };
            if (!d.mail) return d.error ?? "The transmission failed. Try again?";
            const sent = d.mail;
            const all = [sent, ...readMine()].slice(0, MOST);
            setMine(all);
            setBox((b) => b && { ...b, travelling: [sent, ...b.travelling], sent: b.sent + 1 });
            try {
                localStorage.setItem(MINE, JSON.stringify(all));
            } catch {
                /* it goes all the same */
            }
            return sent;
        } catch {
            return "The transmission failed. Are you online?";
        }
    }, []);

    const all = useMemo(() => {
        const known = new Map<string, Mail>();
        for (const m of [...(box?.arrived ?? []), ...(box?.travelling ?? [])]) known.set(m.id, m);
        // (one's own are readable to oneself all along)
        for (const m of mine) known.set(m.id, { ...known.get(m.id), ...m });
        return [...known.values()];
    }, [box, mine]);
    return { box, all, mine, down, clock, send };
}
