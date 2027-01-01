"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { SunNow } from "@/app/api/sun/route";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";

// Low power mode: a short glitch, the page's colour drains away, and it stays
// black and white until the visitor presses the button. What sets it off:
//   night    midnight to 5am on the visitor's own clock, once a night
//   flare    a real solar flare, class M or X, in the last six hours (NOAA, by
//            way of /api/sun), once per flare
//   offline  the visitor's connection drops, once per outage
//   sim      the Sun pressed five times quickly (animated-background.tsx), or
//            "Set off a solar flare" in the command menu; says it's a simulation
//   manual   "Low power mode" in the command menu
// The first three come by themselves, so they wait until the visitor isn't
// typing, playing or in a dialog. The colour itself is CSS: globals.css,
// html[data-low-power].

type Why = "night" | "flare" | "offline" | "sim" | "manual";
type Notice = { why: Why; title: string; text: string };

const SETTLE_MS = 20_000; // nothing by itself this soon after arriving
const FLARE_HOURS = 6;
const NOTE_MS = 12_000; // then the notice folds into its button

const stored = (key: string, value?: string) => {
    try {
        if (value === undefined) return localStorage.getItem(key);
        localStorage.setItem(key, value);
    } catch {
        /* ignore */
    }
    return null;
};

/** Is the visitor in the middle of something? */
function busy(lastPress: number) {
    if (document.hidden || performance.now() - lastPress < 3000) return true;
    if (document.activeElement?.matches("input, textarea, select, iframe, [contenteditable='true']")) return true;
    if (document.documentElement.hasAttribute("data-solar-view") || document.querySelector("[data-defense-mode], [data-no-tilt]:hover, [data-no-tilt]:focus-within")) return true;
    return [...document.querySelectorAll("[role='dialog'], [role='alertdialog'], [aria-modal='true']")].some((e) => e.checkVisibility?.() ?? true);
}

const ago = (ms: number) => {
    const min = Math.max(1, Math.round(ms / 60_000));
    return min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`;
};

export function LowPower() {
    const reduce = useReducedMotion();
    const [notice, setNotice] = useState<Notice | null>(null);
    const [folded, setFolded] = useState(false);
    const [glitch, setGlitch] = useState(false);
    const [restored, setRestored] = useState(false);
    const on = useRef<Why | null>(null);
    // The solar system view (animated-background.tsx) fades the page away, and this
    // with it: while it's open, the notice and its button sit above it instead
    const [solar, setSolar] = useState(false);
    useEffect(() => {
        const html = document.documentElement;
        const read = () => setSolar(html.hasAttribute("data-solar-view"));
        read();
        const mo = new MutationObserver(read);
        mo.observe(html, { attributes: true, attributeFilter: ["data-solar-view"] });
        return () => mo.disconnect();
    }, []);

    const start = useCallback((n: Notice) => {
        const already = on.current !== null;
        on.current = n.why;
        setNotice(n);
        setFolded(false);
        setRestored(false);
        document.documentElement.setAttribute("data-low-power", "on");
        if (!already) setGlitch(true);
        trackEvent("low_power", { why: n.why });
    }, []);

    const restore = useCallback(() => {
        on.current = null;
        setNotice(null);
        setRestored(true);
        document.documentElement.setAttribute("data-low-power", "off");
    }, []);

    // "off" is only for the colour's way back; then the page has no filter at all
    useEffect(() => {
        if (!restored) return;
        const id = window.setTimeout(() => {
            setRestored(false);
            if (!on.current) document.documentElement.removeAttribute("data-low-power");
        }, 2600);
        return () => window.clearTimeout(id);
    }, [restored]);
    useEffect(() => {
        if (!glitch) return;
        const id = window.setTimeout(() => setGlitch(false), 600);
        return () => window.clearTimeout(id);
    }, [glitch]);
    useEffect(() => {
        if (!notice) return;
        const id = window.setTimeout(() => setFolded(true), NOTE_MS);
        return () => window.clearTimeout(id);
    }, [notice]);
    useEffect(() => () => document.documentElement.removeAttribute("data-low-power"), []);

    // By themselves: night, flare, offline
    useEffect(() => {
        if (/[?&]embed=1(&|$)/.test(window.location.search)) return;
        const arrived = performance.now();
        let lastPress = -Infinity;
        let flare: { cls: string; at: string } | null = null;
        let outage = false; // one not yet shown
        let had = false; // night or a flare already, this visit
        let back = false; // the notice says we're online again

        const check = () => {
            if (outage && !navigator.onLine && (on.current !== "offline" || back) && !busy(lastPress)) {
                outage = back = false;
                return start({ why: "offline", title: "Connection lost.", text: "Running on backup power. What's already loaded still works." });
            }
            if (had || on.current || performance.now() - arrived < SETTLE_MS || busy(lastPress)) return;
            if (flare && stored("low-power-flare") !== flare.at) {
                had = true;
                stored("low-power-flare", flare.at);
                return start({ why: "flare", title: `Solar flare, class ${flare.cls}.`, text: `A real one, ${ago(Date.now() - Date.parse(flare.at))}, measured by NOAA. Low power mode.` });
            }
            const now = new Date();
            // (the date it is this night: the same from midnight to 5am)
            const night = now.toDateString();
            if (now.getHours() < 5 && stored("low-power-night") !== night) {
                had = true;
                stored("low-power-night", night);
                start({ why: "night", title: "Night shift.", text: `It's ${now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} where you are. Low power mode.` });
            }
        };

        const press = () => (lastPress = performance.now());
        const offline = () => {
            outage = true;
            check();
        };
        const online = () => {
            outage = false;
            if (on.current === "offline") {
                back = true;
                setNotice({ why: "offline", title: "You're back online.", text: "Main power is ready when you are." });
                setFolded(false);
            }
        };
        const sim = () => start({ why: "sim", title: "You set off a solar flare.", text: "Only a simulation. The real Sun is fine." });
        const manual = () => (on.current ? restore() : start({ why: "manual", title: "Low power mode.", text: "Saving energy, one colour at a time." }));

        const timer = window.setInterval(check, 2000);
        const ask = window.setTimeout(() => {
            fetch("/api/sun")
                .then((r) => (r.ok ? (r.json() as Promise<SunNow>) : null))
                .then((sun) => {
                    const f = sun?.strongFlare;
                    if (f && Date.now() - Date.parse(f.at) < FLARE_HOURS * 3_600_000) flare = f;
                })
                .catch(() => {});
        }, SETTLE_MS - 6000);
        window.addEventListener("pointerdown", press, true);
        window.addEventListener("offline", offline);
        window.addEventListener("online", online);
        window.addEventListener("solar-flare", sim);
        window.addEventListener("low-power", manual);
        return () => {
            window.clearInterval(timer);
            window.clearTimeout(ask);
            window.removeEventListener("pointerdown", press, true);
            window.removeEventListener("offline", offline);
            window.removeEventListener("online", online);
            window.removeEventListener("solar-flare", sim);
            window.removeEventListener("low-power", manual);
        };
    }, [start, restore]);

    const ui = (
        <>
            {glitch && !reduce && (
                <div aria-hidden className="low-power-glitch pointer-events-none fixed inset-0 z-[9990] overflow-hidden">
                    <i /><i /><i /><i /><i />
                </div>
            )}
            {/* top right, clear of the menu, the section label and the rocket; under open menus and dialogs */}
            <div
                data-sky-view-avoid
                className={cn("pointer-events-none fixed left-[4.25rem] right-4 z-[4990] flex justify-end lg:left-auto lg:right-6 lg:top-[6.5rem]", solar ? "top-[7.25rem]" : "top-11")}
            >
                <AnimatePresence mode="wait">
                    {notice ? (
                        <motion.div
                            key="on"
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0, transition: { delay: reduce ? 0 : 0.45, duration: 0.25 } }}
                            exit={{ opacity: 0, transition: { duration: 0.15 } }}
                            className="pointer-events-auto max-w-[19rem] rounded-2xl border border-white/25 bg-neutral-950/95 p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.6)]"
                        >
                            <div role="status" className={folded ? "sr-only" : "px-2.5 pb-2.5 pt-1.5"}>
                                <p className="text-sm font-semibold text-white">{notice.title}</p>
                                <p className="mt-0.5 text-sm leading-snug text-neutral-300">{notice.text}</p>
                            </div>
                            <button
                                type="button"
                                onClick={restore}
                                className="min-h-9 w-full rounded-xl bg-white px-4 text-sm font-semibold text-neutral-950 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                            >
                                Bring back the colour
                            </button>
                        </motion.div>
                    ) : (
                        restored && (
                            <motion.p
                                key="off"
                                role="status"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="rounded-full border border-teal-300/50 bg-neutral-950/95 px-4 py-2 text-sm font-semibold text-teal-200"
                            >
                                Power restored
                            </motion.p>
                        )
                    )}
                </AnimatePresence>
            </div>
        </>
    );
    return solar ? createPortal(ui, document.body) : ui;
}
