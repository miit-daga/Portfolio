"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// Heads-up for phone visitors: the full experience lives on desktop. Shows a
// few seconds after entry; a dismissal silences it for 24 hours.
const STORAGE_KEY = "mobile-notice-dismissed-at";
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const MobileNotice = () => {
    const [show, setShow] = useState(false);

    useEffect(() => {
        try {
            const dismissedAt = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10);
            if (Date.now() - dismissedAt < COOLDOWN_MS) return;
        } catch {
            /* ignore */
        }
        // (nor on a phone held sideways, where it would cover the hero)
        if (window.innerWidth >= 768 || window.innerHeight < 500) return;
        const t = window.setTimeout(() => setShow(true), 3500);
        return () => clearTimeout(t);
    }, []);

    // (while it's up, Mission Control's button, which would sit on it, steps aside)
    useEffect(() => {
        document.documentElement.toggleAttribute("data-mobile-notice", show);
        return () => document.documentElement.removeAttribute("data-mobile-notice");
    }, [show]);

    const dismiss = () => {
        setShow(false);
        try {
            localStorage.setItem(STORAGE_KEY, String(Date.now()));
        } catch {
            /* ignore */
        }
    };

    return (
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 40 }}
                    transition={{ type: "spring", stiffness: 260, damping: 26 }}
                    className="fixed inset-x-4 bottom-4 z-[6000] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-teal-500/30 bg-neutral-950/95 py-2.5 pl-4 pr-2.5 shadow-[0_0_30px_rgba(45,212,191,0.2)]"
                >
                    <p className="flex-1 text-sm leading-snug text-neutral-200">Pocket edition: there&apos;s more to play with on a desktop.</p>
                    <button
                        type="button"
                        onClick={dismiss}
                        className="shrink-0 rounded-full border border-teal-500/40 bg-teal-500/15 px-4 py-2 text-sm font-medium text-teal-200 transition-colors hover:bg-teal-500/25"
                    >
                        Got it
                    </button>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
