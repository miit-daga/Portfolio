"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { IconCheck } from "@tabler/icons-react";

// Copy feedback, shared by Contact, the publication "Cite" chips, the Gravity
// Assist challenge link and the resume computer's PAPERS disk.
//   SwapText    one label crossfades to the next (rising a few px) instead of
//               swapping in one frame
//   PopCheck    a check that pops in on a "pop" spring
//   CopiedSwap  an icon that crossfades to a popping check, beside SwapText

const POP = { type: "spring" as const, stiffness: 520, damping: 16 };

export function SwapText({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
    const reduce = useReducedMotion();
    return (
        <AnimatePresence mode="wait" initial={false}>
            <motion.span
                key={id}
                className={className ?? "inline-block"}
                initial={reduce ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
                transition={{ duration: reduce ? 0 : 0.14 }}
            >
                {children}
            </motion.span>
        </AnimatePresence>
    );
}

export function PopCheck({ className }: { className?: string }) {
    const reduce = useReducedMotion();
    return (
        <motion.span className="inline-flex" initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={reduce ? { duration: 0 } : { opacity: { duration: 0.12 }, scale: POP }}>
            <IconCheck className={className ?? "h-3.5 w-3.5"} aria-hidden />
        </motion.span>
    );
}

export function CopiedSwap({ copied, icon, text, copiedText }: { copied: boolean; icon: React.ReactNode; text: string; copiedText: string }) {
    const reduce = useReducedMotion();
    return (
        <>
            <span className="relative inline-flex h-6 w-6 shrink-0">
                <motion.span
                    className="absolute inset-0 flex items-center justify-center"
                    initial={false}
                    animate={{ opacity: copied ? 0 : 1 }}
                    transition={{ duration: reduce ? 0 : 0.15 }}
                >
                    {icon}
                </motion.span>
                <motion.span
                    className="absolute inset-0 flex items-center justify-center"
                    initial={false}
                    animate={{ opacity: copied ? 1 : 0, scale: copied ? 1 : reduce ? 1 : 0.6 }}
                    transition={reduce ? { duration: 0 } : { opacity: { duration: 0.12 }, scale: POP }}
                >
                    <IconCheck className="h-6 w-6" />
                </motion.span>
            </span>
            <SwapText id={copied ? "copied" : "text"} className="">
                {copied ? copiedText : text}
            </SwapText>
        </>
    );
}
