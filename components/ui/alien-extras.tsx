"use client";
import { AnimatePresence, motion } from "framer-motion";

// What goes with the idle alien (idle-alien.tsx): what he says, the fragment he
// hands over when he's caught, and the saucer that comes for him.

export type Shard = { from: { x: number; y: number }; to: { x: number; y: number }; key: number };

/** The fragment he hands over, flying from his hand to the counter. */
export const AlienShard = ({ shard }: { shard: Shard | null }) => (
    <AnimatePresence>
        {shard && (
            <motion.span
                key={shard.key}
                aria-hidden
                className="pointer-events-none fixed left-0 top-0 z-[5001] block h-3.5 w-3.5 rounded-[3px] bg-gradient-to-br from-teal-100 to-teal-500 shadow-[0_0_14px_rgba(45,212,191,0.9)]"
                // rotate here, not rotate-45: the animated transform replaces the class's
                initial={{ x: shard.from.x, y: shard.from.y, scale: 0.4, opacity: 0, rotate: 45 }}
                animate={{
                    x: [shard.from.x, (shard.from.x + shard.to.x) / 2, shard.to.x],
                    y: [shard.from.y, Math.min(shard.from.y, shard.to.y) - 160, shard.to.y],
                    scale: [0.4, 1.5, 0.8],
                    opacity: [0, 1, 1],
                    rotate: [45, 225, 405],
                }}
                exit={{ scale: 2.2, opacity: 0, transition: { duration: 0.25 } }}
                transition={{ duration: 0.95, ease: "easeInOut" }}
            />
        )}
    </AnimatePresence>
);

/** What he says, anchored above his head and growing upward; or a "!" when he's startled. */
export const AlienBubble = ({ text, startled }: { text: string | null; startled: boolean }) => (
    <div className="pointer-events-none absolute bottom-full left-0 right-0 z-10 mb-1.5 flex items-end justify-center">
        <AnimatePresence>
            {text && (
                <motion.div
                    key={text}
                    initial={{ opacity: 0, y: 6, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.9 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="relative w-max max-w-[280px] shrink-0 rounded-xl border border-teal-400/40 bg-black/85 px-3.5 py-1.5 text-center font-mono text-[11px] leading-snug text-teal-100 shadow-[0_0_14px_rgba(45,212,191,0.25)]"
                    style={{ transformOrigin: "bottom center" }}
                >
                    {text}
                    <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-teal-400/40 bg-black/85" />
                </motion.div>
            )}
            {startled && (
                <motion.div
                    key="!"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18 }}
                    className="rounded-full border border-teal-400/50 bg-black/85 px-2 py-0.5 font-mono text-base font-bold text-teal-300"
                >
                    !
                </motion.div>
            )}
        </AnimatePresence>
    </div>
);

/** His ride. step 1: it comes down; 2: its beam is on; 3: he goes up it; 4: it leaves. */
export const AlienRide = ({ step }: { step: number }) => {
    const on = step === 2 || step === 3;
    return (
        <>
            <motion.div
                className="pointer-events-none absolute left-1/2 z-[2] -ml-[118px] w-[236px]"
                style={{ top: -352 }}
                initial={{ y: -460, x: 120, rotate: -7, opacity: 0 }}
                animate={step >= 4 ? { y: -620, x: -260, rotate: 9, opacity: [1, 1, 0] } : { y: 0, x: 0, rotate: 0, opacity: 1 }}
                transition={step >= 4 ? { duration: 0.95, ease: [0.6, 0, 0.9, 0.5] } : { duration: 1.25, ease: [0.16, 0.8, 0.3, 1] }}
            >
                <motion.div animate={{ y: [0, -4, 0], rotate: [0, 0.8, 0, -0.8, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- 6 KB, already its exact size */}
                    <img src="/hero/saucer.webp" alt="" className="block w-full max-w-none" />
                </motion.div>
            </motion.div>
            {/* the beam: brightest at the hatch, softer to its edges and down */}
            <motion.div
                className="pointer-events-none absolute left-1/2 z-0 -ml-[75px] w-[150px]"
                style={{
                    top: -276,
                    bottom: -10,
                    clipPath: "polygon(33% 0, 67% 0, 100% 100%, 0 100%)",
                    background: "linear-gradient(to bottom, rgba(214,240,255,0.62), rgba(150,215,250,0.2) 55%, rgba(125,211,252,0.1))",
                    maskImage: "linear-gradient(to right, transparent, #000 32%, #000 68%, transparent)",
                    WebkitMaskImage: "linear-gradient(to right, transparent, #000 32%, #000 68%, transparent)",
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: on ? [0.8, 1, 0.86] : 0 }}
                transition={on ? { duration: 0.6, repeat: Infinity, repeatType: "mirror" } : { duration: 0.35 }}
            />
            <motion.span
                className="pointer-events-none absolute left-1/2 -bottom-2 -ml-[80px] h-5 w-[160px] rounded-[50%]"
                style={{ background: "radial-gradient(ellipse, rgba(186,230,253,0.55), transparent 70%)" }}
                initial={{ opacity: 0 }}
                animate={{ opacity: on ? 1 : 0 }}
                transition={{ duration: 0.35 }}
            />
        </>
    );
};
