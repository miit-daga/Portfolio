"use client";
import { useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";

// Three live readings in one panel under the contact section: the Deep Space
// Network, the ISS over the visitor, and the Sun. Each is loaded when its tab
// is first opened and then stays mounted (hidden), so going back is instant.

const DsnLive = dynamic(() => import("./dsn-live").then((m) => m.DsnLive), { ssr: false });
const IssPass = dynamic(() => import("./iss-pass").then((m) => m.IssPass), { ssr: false });
const SunToday = dynamic(() => import("./sun-today").then((m) => m.SunToday), { ssr: false });

const TABS = [
    { id: "dsn", label: "Deep space", Panel: DsnLive },
    { id: "iss", label: "The ISS", Panel: IssPass },
    { id: "sun", label: "The Sun", Panel: SunToday },
] as const;

export function LiveFromSpace() {
    const [tab, setTab] = useState(0);
    const [opened, setOpened] = useState<ReadonlySet<number>>(new Set([0]));
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);
    const reduce = useReducedMotion();
    const uid = useId();

    const open = (i: number) => {
        setTab(i);
        setOpened((o) => (o.has(i) ? o : new Set(o).add(i)));
    };
    // Arrow keys move between tabs, as in any tab list
    const onKeyDown = (e: React.KeyboardEvent) => {
        const to = e.key === "ArrowRight" ? tab + 1 : e.key === "ArrowLeft" ? tab - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
        if (to === null) return;
        e.preventDefault();
        const i = (to + TABS.length) % TABS.length;
        open(i);
        buttons.current[i]?.focus();
    };

    return (
        <section aria-label="Live from space" className="mx-auto mt-16 w-full max-w-3xl px-4">
            <div className="rounded-2xl border border-white/10 bg-neutral-950/85 p-5 backdrop-blur-md md:p-7">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.3em] text-amber-300/90">
                        <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 motion-reduce:animate-none" />
                        Live from space
                    </p>
                    <div role="tablist" aria-label="Live from space" onKeyDown={onKeyDown} className="grid grid-cols-3 rounded-full border border-white/10 bg-white/[0.03] p-1">
                        {TABS.map((t, i) => (
                            <button
                                key={t.id}
                                ref={(el) => {
                                    buttons.current[i] = el;
                                }}
                                type="button"
                                role="tab"
                                id={`${uid}-tab-${t.id}`}
                                aria-selected={tab === i}
                                aria-controls={`${uid}-panel-${t.id}`}
                                tabIndex={tab === i ? 0 : -1}
                                onClick={() => open(i)}
                                className={`relative isolate whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${tab === i ? "text-neutral-950" : "text-neutral-300 hover:text-white"}`}
                            >
                                {/* the pill glides to the chosen tab (a "lead" spring) */}
                                {tab === i && (
                                    <motion.span
                                        layoutId={`live-from-space-${uid}`}
                                        aria-hidden
                                        className="absolute inset-0 -z-10 rounded-full bg-amber-300"
                                        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 620, damping: 36 }}
                                    />
                                )}
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                {TABS.map(({ id, Panel }, i) => (
                    <div key={id} role="tabpanel" id={`${uid}-panel-${id}`} aria-labelledby={`${uid}-tab-${id}`} hidden={tab !== i} className="mt-6 min-h-[12rem]">
                        {opened.has(i) && <Panel />}
                    </div>
                ))}
            </div>
        </section>
    );
}
