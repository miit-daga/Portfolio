"use client";
import { motion, useReducedMotion } from "framer-motion";
import { useLean } from "../entry/lean";

// Pull toward the pointer: motion values driven by a spring, so moving the
// mouse never re-renders the component
export const MagneticWrapper = ({
    children,
    strength, // 0 to 1 (Higher = stronger pull)
}: {
    children: React.ReactNode;
    strength: number;
}) => {
    const reduce = useReducedMotion();
    const lean = useLean(strength, !reduce);

    return <motion.div {...lean}>{children}</motion.div>;
};
