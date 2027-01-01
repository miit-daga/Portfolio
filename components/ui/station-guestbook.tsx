"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, useSyncExternalStore } from "react";
import { IconSend, IconX } from "@tabler/icons-react";
import { Odometer } from "./odometer";

// The guestbook, on the main site: every signature is a signal in the sky over the
// ground station (ground-station.tsx), which turns its dish to hear the one you pick.
// This is the book itself, and the field under the station that signs it. Same
// guestbook as the terminal's `guestbook` and `sign` commands (app/api/guestbook), so
// both see the same entries.

export type Signature = { id: string; name: string; message: string; at: string };

const MINE_KEY = "guestbook-mine";

// ---- A small shared store, so the blips and the field agree -------------

type State = { status: "idle" | "loading" | "ready" | "off"; entries: Signature[]; total: number; fresh: string | null };
let state: State = { status: "idle", entries: [], total: 0, fresh: null };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
};

function load() {
    if (state.status !== "idle") return;
    set({ status: "loading" });
    fetch("/api/guestbook?limit=30")
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d: { configured?: boolean; entries?: Signature[]; total?: number }) => {
            if (!d.configured) return set({ status: "off" });
            set({ status: "ready", entries: d.entries ?? [], total: d.total ?? d.entries?.length ?? 0 });
        })
        .catch(() => set({ status: "off" }));
}

const SERVER_STATE = state;
export function useGuestbook() {
    const s = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
    useEffect(load, []);
    return s;
}

export const readMine = (): string[] => {
    try {
        return JSON.parse(localStorage.getItem(MINE_KEY) || "[]");
    } catch {
        return [];
    }
};

export function ago(iso: string): string {
    const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    if (s < 60) return "just now";
    const m = s / 60;
    if (m < 60) return `${Math.floor(m)} min ago`;
    const h = m / 60;
    if (h < 24) return `${Math.floor(h)} h ago`;
    const d = h / 24;
    if (d < 30) return `${Math.floor(d)} ${Math.floor(d) === 1 ? "day" : "days"} ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

// ---- Signing --------------------------------------------------------------

export const GuestbookSignal = () => {
    const s = useGuestbook();
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState("");
    const [message, setMessage] = useState("");
    const [callsign, setCallsign] = useState("");
    const [status, setStatus] = useState<{ kind: "sending" | "error" | "sent"; text: string } | null>(null);

    // Opened from the command palette's "Sign the guestbook"
    useEffect(() => {
        const onOpen = (e: Event) => {
            e.preventDefault(); // (heard: it needn't ask again)
            setEditing(true);
            setStatus(null);
        };
        window.addEventListener("open-guestbook", onOpen);
        return () => window.removeEventListener("open-guestbook", onOpen);
    }, []);

    useEffect(() => {
        try {
            setCallsign(sessionStorage.getItem("visitor-callsign") ?? "");
        } catch {
            /* ignore */
        }
    }, [editing]);

    if (s.status !== "ready") return null;

    const send = async () => {
        const text = message.trim();
        if (!text || status?.kind === "sending") return;
        setStatus({ kind: "sending", text: "Sending…" });
        try {
            const res = await fetch("/api/guestbook", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: name.trim() || callsign || "anonymous", message: text }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.entry) {
                setStatus({ kind: "error", text: data.error || "The signal did not get through. Try again?" });
                return;
            }
            const entry = data.entry as Signature;
            try {
                localStorage.setItem(MINE_KEY, JSON.stringify([...readMine(), entry.id].slice(-20)));
            } catch {
                /* ignore */
            }
            set({ entries: [entry, ...state.entries].slice(0, 30), total: state.total + 1, fresh: entry.id });
            window.dispatchEvent(new CustomEvent("guestbook-signed", { detail: { name: entry.name } }));
            setMessage("");
            setEditing(false);
            setStatus({ kind: "sent", text: "Signal received. Yours is the amber one." });
            window.setTimeout(() => setStatus((st) => (st?.kind === "sent" ? null : st)), 6000);
        } catch {
            setStatus({ kind: "error", text: "The signal did not get through. Try again?" });
        }
    };

    const count = s.total;

    return (
        <div className="flex w-full max-w-md flex-col items-center gap-1.5">
            <AnimatePresence mode="wait" initial={false}>
                {editing ? (
                    <motion.form
                        key="form"
                        className="flex w-full items-center gap-1.5 rounded-full border border-teal-400/30 bg-black/80 p-1 pl-3 shadow-[0_0_18px_rgba(45,212,191,0.12)]"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={(e) => {
                            e.preventDefault();
                            send();
                        }}
                        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
                    >
                        {/* (16px on phones, so iOS doesn't zoom in when they are tapped) */}
                        <input
                            aria-label="Your name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={24}
                            placeholder={callsign || "Name"}
                            className="w-[6.5rem] shrink-0 bg-transparent text-base text-teal-200 placeholder:text-teal-200/50 focus:outline-none sm:w-[6rem] sm:text-sm"
                        />
                        <span className="h-4 w-px shrink-0 bg-white/15" />
                        <input
                            // The form mounts once the button has faded out, so focus on mount
                            autoFocus
                            aria-label="Your message"
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            maxLength={140}
                            placeholder="Say something to the station"
                            className="min-w-0 flex-1 bg-transparent text-base text-neutral-100 placeholder:text-neutral-500 focus:outline-none sm:text-sm"
                        />
                        <button
                            type="submit"
                            aria-label="Send signal"
                            disabled={!message.trim() || status?.kind === "sending"}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-400/90 text-neutral-950 transition hover:bg-teal-300 disabled:opacity-40"
                        >
                            <IconSend className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            aria-label="Cancel"
                            onClick={() => setEditing(false)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-neutral-200"
                        >
                            <IconX className="h-3.5 w-3.5" />
                        </button>
                    </motion.form>
                ) : (
                    <motion.button
                        key="open"
                        type="button"
                        onClick={() => {
                            setEditing(true);
                            setStatus(null);
                        }}
                        data-sky-avoid
                        className="group flex min-h-[42px] items-center gap-3 rounded-full border border-white/15 bg-neutral-950 py-1 pl-5 pr-1.5 text-sm text-neutral-200 transition-colors hover:border-teal-300/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.18 }}
                    >
                        {count ? (
                            <span>
                                <Odometer rollIn value={count} /> {count === 1 ? "signal" : "signals"} received
                            </span>
                        ) : (
                            "Nothing heard yet"
                        )}
                        <span className="rounded-full bg-teal-300 px-3.5 py-1.5 font-medium text-neutral-950 transition-colors group-hover:bg-teal-200">Send yours</span>
                    </motion.button>
                )}
            </AnimatePresence>
            <p
                aria-live="polite"
                className={`min-h-[16px] text-xs ${status?.kind === "error" ? "text-rose-300" : status?.kind === "sent" ? "text-amber-200" : "text-neutral-500"}`}
            >
                {status?.text ?? ""}
            </p>
        </div>
    );
};
