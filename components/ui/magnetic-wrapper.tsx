"use client";
import { useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

// Pull toward the pointer: motion values driven by a "follow" spring (no
// overshoot, no lag), so moving the mouse never re-renders the component. The
// resting centre is measured once on entering, not from the moving element.
const FOLLOW = { stiffness: 900, damping: 50 };

export const MagneticWrapper = ({
    children,
    className,
    strength = 0.3, // 0 to 1 (Higher = stronger pull)
}: {
    children: React.ReactNode;
    className?: string;
    strength?: number;
}) => {
    const ref = useRef<HTMLDivElement>(null);
    const reduce = useReducedMotion();
    const tx = useMotionValue(0);
    const ty = useMotionValue(0);
    const x = useSpring(tx, FOLLOW);
    const y = useSpring(ty, FOLLOW);
    const centre = useRef<{ x: number; y: number } | null>(null);

    const measure = () => {
        const el = ref.current;
        if (!el) return null;
        const r = el.getBoundingClientRect();
        // (the rect includes the current pull; take it off to get the resting centre)
        return { x: r.left + r.width / 2 - x.get(), y: r.top + r.height / 2 - y.get() };
    };

    const onEnter = () => {
        centre.current = measure();
    };

    const onMove = (e: React.MouseEvent) => {
        if (reduce) return;
        const c = centre.current ?? (centre.current = measure());
        if (!c) return;
        tx.set((e.clientX - c.x) * strength);
        ty.set((e.clientY - c.y) * strength);
    };

    const reset = () => {
        centre.current = null;
        tx.set(0);
        ty.set(0);
    };

    return (
        <motion.div
            ref={ref}
            onMouseEnter={onEnter}
            onMouseMove={onMove}
            onMouseLeave={reset}
            style={{ x, y }}
            className={cn(className)}
        >
            {children}
        </motion.div>
    );
};
