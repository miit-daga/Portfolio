"use client";
import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { useCalmLoop } from "./calm-loop";

// A small computer in the hero's corner (Hero.tsx): the terminal desk's
// display and tower, typing commands on its screen. It opens the
// terminal, which on a large screen is the desk (app/terminal/desk.tsx)

const FLOAT = { frames: { y: [0, -4, 0] }, duration: 5 };
const LINES = ["help", "play snake", "sign hi!", "ls /Volumes", "duck", "selfie"];

export function MiniDesk() {
    const reduce = useReducedMotion();
    const [text, setText] = useState("");
    // It floats and types only while it's on the screen (never on a phone, which hides it)
    const ref = useRef<HTMLSpanElement>(null);
    const seen = useRef(false);
    seen.current = useInView(ref);
    useCalmLoop(ref, FLOAT, !reduce);
    useEffect(() => {
        if (reduce) {
            setText(LINES[0]);
            return;
        }
        let line = 0;
        let at = 0;
        let back = false;
        let id = 0;
        const tick = () => {
            if (!seen.current) {
                id = window.setTimeout(tick, 300);
                return;
            }
            const word = LINES[line];
            if (!back) {
                at += 1;
                setText(word.slice(0, at));
                if (at >= word.length) back = true;
                id = window.setTimeout(tick, at >= word.length ? 1600 : 110);
            } else {
                at -= 1;
                setText(word.slice(0, Math.max(0, at)));
                if (at <= 0) {
                    back = false;
                    line = (line + 1) % LINES.length;
                }
                id = window.setTimeout(tick, at <= 0 ? 400 : 45);
            }
        };
        id = window.setTimeout(tick, 1200);
        return () => window.clearTimeout(id);
    }, [reduce]);

    return (
        <a
            href="/terminal.html"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open the terminal: a desk in orbit"
            className="group relative -mr-4 flex items-end rounded-xl pt-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
            {/* a caption, on hover */}
            <span className="pointer-events-none absolute -top-3 right-0 whitespace-nowrap rounded-full border border-teal-400/30 bg-black/80 px-2 py-0.5 font-mono text-[10px] text-teal-200 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                a desk in orbit · step in
            </span>
            {/* (as wide as the space beside the portrait's arm, which ends 208px past three quarters of the window) */}
            {/* the desk, modelled and path traced once; its display is live, laid over the glass */}
            <span ref={ref} className="relative block aspect-[426/232] w-[clamp(84px,calc(25vw-242px),150px)] [container-type:inline-size]">
                {/* eslint-disable-next-line @next/next/no-img-element -- 11 KB, already its exact size */}
                <img src="/hero/desk.webp" alt="" draggable={false} className="absolute inset-0 h-full w-full" />
                <span
                    className="absolute flex items-start overflow-hidden bg-[#020607] px-[4cqw] py-[2.6cqw] font-mono text-[5cqw] font-normal leading-[6.7cqw] text-teal-300 transition-shadow duration-300 group-hover:shadow-[0_0_26px_rgba(45,212,191,0.55)]"
                    style={{ left: "10.9%", top: "16.8%", width: "49%", height: "52.4%", backgroundImage: "radial-gradient(ellipse at 40% 30%, rgba(45,212,191,0.16), transparent 70%)" }}
                >
                    <span className="text-teal-500">$</span>
                    <span className="ml-1 whitespace-nowrap">{text}</span>
                    <span className="ml-px inline-block h-[6cqw] w-[3.3cqw] animate-pulse bg-teal-300 motion-reduce:animate-none" />
                    {/* the room's light across the glass */}
                    <span className="absolute inset-0" style={{ background: "linear-gradient(118deg, rgba(255,255,255,0.10), rgba(255,255,255,0.02) 32%, transparent 33%)" }} />
                </span>
            </span>
        </a>
    );
}
