"use client";
import { motion, type MotionStyle } from "framer-motion";

// The frosted glass behind a tilting card. Browsers don't blur what is behind an
// element inside a 3D scene (transform-style: preserve-3d), which the cards need
// for their lift. So the blur is its own flat layer, a sibling placed before the
// card's 3D box, tilting by the same values. Sits in the wrapper's p-2.
export const CardBackdrop = ({ tilt }: { tilt?: Pick<MotionStyle, "rotateX" | "rotateY"> }) => (
    <motion.div aria-hidden style={tilt} className="pointer-events-none absolute inset-2 rounded-2xl backdrop-blur-lg" />
);
