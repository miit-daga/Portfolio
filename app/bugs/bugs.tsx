"use client";
import { useEffect, useRef } from "react";
import { useEntrance } from "@/lib/motion";
import { Caught } from "./caught";
import { Filter } from "./filter";
import { Orders } from "./orders";
import { Prices } from "./prices";
import { Shop } from "./shop";
import { Spot } from "./spot";
import { Stock } from "./stock";
import { Trip } from "./trip";

// The bugs Miit fixed in other people's projects, and the check he added to one, for a visitor to run into (lib/bugs.ts).

const SETTLED_MS = 500;
/** Come to from a link to one of them: straight there, and once more when the browser's own gliding is over, unless the visitor has moved. */
function useArrival() {
    useEffect(() => {
        const one = window.location.hash && document.getElementById(window.location.hash.slice(1));
        if (!one) return;
        const go = () => one.scrollIntoView({ behavior: "instant" as ScrollBehavior });
        const again = window.setTimeout(go, SETTLED_MS);
        const leave = () => window.clearTimeout(again);
        const moves = ["wheel", "touchstart", "keydown"] as const;
        moves.forEach((m) => window.addEventListener(m, leave, { passive: true, once: true }));
        go();
        return () => {
            leave();
            moves.forEach((m) => window.removeEventListener(m, leave));
        };
    }, []);
}

export function Bugs() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    useArrival();
    return (
        <div ref={page} className="min-h-dvh overflow-x-clip bg-[#07080b] text-white">
            <div className="mx-auto max-w-[84rem] px-5 md:px-8">
                <header className="pb-12 pt-6 lg:pb-16 lg:pt-9">
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-white">← Miit Daga</a>
                    <h1 data-enter="title" className="mt-10 max-w-4xl font-display text-[clamp(2.7rem,7vw,5.6rem)] font-bold leading-[0.94] tracking-tight">Meet the bugs I fixed</h1>
                    <p data-enter className="mt-5 max-w-xl text-lg leading-snug text-neutral-200">Seven of them, and first a mistake I taught a tool to catch, all in software that a great many people build on. Run into each yourself, then switch my work on. The logic is the projects&apos; own, working in your browser.</p>
                </header>
                <Spot />
                <Stock />
                <Orders />
                <Shop />
                <Caught />
                <Filter />
                <Trip />
                <Prices />
                <footer className="border-t border-white/10 py-10 text-[13px] leading-snug text-neutral-500">The raccoon is the test photo that comes with SciPy, by Judy Weggelaar.</footer>
            </div>
        </div>
    );
}
