"use client";
import { motion, useMotionTemplate, useReducedMotion, useTransform, type MotionValue } from "framer-motion";

// The awards on the achievement cards: two silver medals on their ribbons, struck
// for what each was won with, and a glass plaque for the certificate (drawn here; it
// isn't the issuer's own mark). Modelled and path traced once, so the page only
// shows pictures. Pointed at, a medal swings on its ribbon, and the light moves
// over it with the cursor.

export type Award = "synapse" | "hackovation" | "cloud";
const PICTURE: Record<Award, { w: number; h: number; shape: string }> = {
    // `shape`: where the metal is, for the light to stay on it
    synapse: { w: 168, h: 220, shape: "circle(28.6% at 50% 71.4%)" },
    hackovation: { w: 168, h: 220, shape: "circle(28.6% at 50% 71.4%)" },
    cloud: { w: 176, h: 190, shape: "polygon(48% 4%, 93% 24%, 93% 73%, 50% 96%, 8% 74%, 8% 26%)" },
};

export function AwardPicture({ award, isHovered, pointerX, pointerY }: { award: Award; isHovered: boolean; pointerX: MotionValue<number>; pointerY: MotionValue<number> }) {
    const reduce = useReducedMotion();
    const { w, h, shape } = PICTURE[award];
    const hangs = award !== "cloud";
    const x = useTransform(pointerX, [-0.5, 0.5], ["10%", "90%"]);
    const y = useTransform(pointerY, [-0.5, 0.5], ["35%", "95%"]);
    const light = useMotionTemplate`radial-gradient(circle at ${x} ${y}, rgba(255,255,255,0.55), rgba(255,255,255,0.1) 30%, transparent 52%)`;
    return (
        <motion.div
            aria-hidden
            // (the ribbons come over the card's top edge)
            className={hangs ? "relative -mt-[46px]" : "relative -mt-1 mb-[2px]"}
            style={{ width: w, height: h, transformOrigin: "50% -20%" }}
            animate={reduce || !isHovered ? { rotate: 0, y: 0 } : hangs ? { rotate: [0, 5, -3.6, 2.2, -1.1, 0] } : { y: -4 }}
            transition={hangs && isHovered ? { duration: 2.4, times: [0, 0.16, 0.4, 0.62, 0.82, 1], ease: "easeInOut" } : { duration: 0.4, ease: "easeOut" }}
        >
            {/* eslint-disable-next-line @next/next/no-img-element -- already its exact size */}
            <img src={`/hero/award-${award}.webp`} alt="" loading="lazy" draggable={false} className="h-full w-full" />
            <motion.span className="pointer-events-none absolute inset-0 mix-blend-soft-light transition-opacity duration-300" style={{ background: light, clipPath: shape, opacity: isHovered ? 1 : 0 }} />
        </motion.div>
    );
}
