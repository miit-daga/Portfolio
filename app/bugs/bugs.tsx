"use client";
import { useRef } from "react";
import { useEntrance } from "@/lib/motion";
import { Filter } from "./filter";
import { Shop } from "./shop";
import { Trip } from "./trip";

// The bugs Miit fixed in other people's projects, for a visitor to run into (lib/bugs.ts).

export function Bugs() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    return (
        <div ref={page} className="min-h-dvh overflow-x-clip bg-[#07080b] text-white">
            <div className="mx-auto max-w-[84rem] px-5 md:px-8">
                <header className="pb-12 pt-6 lg:pb-16 lg:pt-9">
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-white">← Miit Daga</a>
                    <h1 data-enter="title" className="mt-10 max-w-4xl font-display text-[clamp(2.7rem,7vw,5.6rem)] font-bold leading-[0.94] tracking-tight">Meet the bugs I fixed</h1>
                    <p data-enter className="mt-5 max-w-xl text-lg leading-snug text-neutral-200">Three of them, in software that a great many people build on. Run into each one yourself, then switch my fix on. The logic is the projects&apos; own, working in your browser.</p>
                </header>
                <Shop />
                <Filter />
                <Trip />
                <footer className="border-t border-white/10 py-10 text-[13px] leading-snug text-neutral-500">The raccoon is the test photo that comes with SciPy, by Judy Weggelaar.</footer>
            </div>
        </div>
    );
}
