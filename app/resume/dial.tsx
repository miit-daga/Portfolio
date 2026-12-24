import { motion } from "framer-motion";

/** Where a dial points at each of its three positions (degrees). */
export const ANGLE = [-55, 0, 55];

// A dial that turns to three positions, labelled with where it is
export function Dial({ label, value, angle, onTurn }: { label: string; value: string; angle: number; onTurn: () => void }) {
    return (
        <button type="button" onClick={onTurn} className="group flex flex-col items-center gap-1 focus-visible:outline-none" aria-label={`${label}: ${value}. Turn it`}>
            <span className="relative block h-9 w-9 sm:h-11 sm:w-11">
                {/* ticks for the three positions */}
                {ANGLE.map((a) => (
                    <span key={a} aria-hidden className="absolute left-1/2 top-1/2 h-full w-px -translate-x-1/2 -translate-y-1/2" style={{ transform: `translate(-50%,-50%) rotate(${a}deg)` }}>
                        <span className="absolute left-0 top-[-3px] h-1.5 w-px bg-stone-500/70" />
                    </span>
                ))}
                <motion.span
                    className="absolute inset-1 rounded-full group-focus-visible:ring-2 group-focus-visible:ring-emerald-500/70"
                    style={{
                        background: "radial-gradient(circle at 35% 30%, #57534e, #1c1917 70%)",
                        boxShadow: "0 2px 3px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 0 0 2px rgba(0,0,0,0.25)",
                    }}
                    animate={{ rotate: angle }}
                    transition={{ type: "spring", stiffness: 280, damping: 16 }}
                >
                    <span className="absolute left-1/2 top-1 h-3 w-[3px] -translate-x-1/2 rounded-full bg-amber-200" />
                </motion.span>
            </span>
            <span className="font-mono text-[7px] uppercase leading-none tracking-[0.15em] text-stone-500 sm:text-[8px]">
                {label} <span className="text-stone-700">{value}</span>
            </span>
        </button>
    );
}
