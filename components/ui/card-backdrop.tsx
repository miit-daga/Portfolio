"use client";
import { motion, type MotionStyle } from "framer-motion";

// The dark pane behind a tilting card, so the sky stays faint behind its text.
// Not a backdrop blur: the sky is a canvas that moves on every frame, so each
// blurred card had to be blurred again on each of them, and in Chrome a card could
// blink to the bare sky. The same goes for every card in the page's
// body: a darker background, no blur. Sits in the wrapper's p-2, tilting by the
// card's own values.
export const CardBackdrop = ({ tilt }: { tilt?: Pick<MotionStyle, "rotateX" | "rotateY"> }) => (
    <motion.div aria-hidden style={tilt} className="pointer-events-none absolute inset-2 rounded-2xl bg-black/60" />
);
