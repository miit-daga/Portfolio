"use client";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

// A whole number whose digits roll like an odometer when it changes. Each digit
// is a column of 0-9 moved by transform on a "settle" spring (one soft
// overshoot); digits are tabular, so the width doesn't jump as it counts.
// Screen readers get the plain number; under reduced motion digits switch
// instantly.
const SETTLE = { type: "spring" as const, stiffness: 280, damping: 22 };
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function Odometer({ value, className }: { value: number; className?: string }) {
    const reduce = useReducedMotion();
    const n = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
    const digits = String(n).split("").map(Number);
    return (
        <span className={cn("inline-flex tabular-nums", className)}>
            <span className="sr-only">{n}</span>
            <span aria-hidden className="inline-flex">
                {digits.map((d, i) => (
                    // keyed from the right, so existing columns stay put when a digit is added
                    <span key={digits.length - i} className="relative inline-block h-[1em] overflow-hidden leading-none">
                        <motion.span
                            className="flex flex-col"
                            initial={false}
                            animate={{ y: `${-d}em` }}
                            transition={reduce ? { duration: 0 } : SETTLE}
                        >
                            {DIGITS.map((k) => (
                                <span key={k} className="block h-[1em] leading-none">
                                    {k}
                                </span>
                            ))}
                        </motion.span>
                    </span>
                ))}
            </span>
        </span>
    );
}
