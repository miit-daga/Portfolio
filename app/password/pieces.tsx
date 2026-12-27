"use client";
import { useRef } from "react";
import { gsap, useMotion } from "@/lib/motion";
import { joined, type Part } from "@/lib/password";

/** From red to green, so far (0 to 1) along. */
const inkAt = (far: number) => `hsl(${Math.round(355 + Math.max(0, Math.min(1, far)) * 145) % 360} 88% 68%)`;
/** Red for what's guessed at once, green for what takes some guessing. */
const inkFor = (guesses: number) => inkAt((Math.log10(Math.max(1, guesses)) - 3) / 11);
/** Red for what's gone within the day, green for what outlasts anyone. */
export const inkForTime = (seconds: number) => inkAt((Math.log10(Math.max(1, seconds)) - 5) / 5.5);

/** The password, taken apart: each piece with what gives it away under it. */
export function Pieces({ parts, hidden }: { parts: Part[]; hidden: boolean }) {
    const box = useRef<HTMLUListElement>(null);
    const shown = joined(parts);
    useMotion(box, (el) => {
        gsap.from(el.querySelectorAll("[data-line]"), { scaleX: 0, transformOrigin: "left", duration: 0.45, ease: "power3.out", stagger: 0.06 });
        gsap.from(el.querySelectorAll("[data-why]"), { opacity: 0, y: 8, duration: 0.4, ease: "power2.out", stagger: 0.06, delay: 0.12 });
    }, shown.map((p) => p.text).join("\u0000"));
    return (
        <ul ref={box} className="flex min-h-[7.5rem] flex-wrap gap-x-3 gap-y-5">
            {shown.map((p, i) => (
                <li key={i} style={{ color: inkFor(p.guesses) }} className="min-w-[4.5rem] max-w-full">
                    <span className="block whitespace-pre font-mono text-[clamp(1.7rem,4.4vw,3.4rem)] font-semibold leading-none tracking-tight [overflow-wrap:anywhere]">{hidden ? "•".repeat([...p.text].length) : p.text.replaceAll(" ", "␣")}</span>
                    <span data-line aria-hidden className="mt-3 block h-[3px] rounded-full bg-current" />
                    <span data-why className="mt-2 block max-w-[11rem] text-[15px] leading-snug text-neutral-200">{p.says}</span>
                </li>
            ))}
        </ul>
    );
}
