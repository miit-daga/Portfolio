"use client"
import { useId, useRef } from "react"
import { motion, SVGMotionProps, useInView } from "framer-motion"
import { useCalmLoop } from "./calm-loop"
interface RocketIconProps extends SVGMotionProps<SVGSVGElement> {
    ref?: React.Ref<SVGSVGElement>
    isIgnited?: boolean
    /** Burn on the page's shared rhythm (lib/calm.ts): for one that's small, and always on the screen. */
    calm?: boolean
    /** Burn by the browser's own keyframes, at every frame: for one that burns for as long as it's seen. */
    steady?: boolean
}

// The plume, from the engine's mouth: a wide soft sheath, a brighter body and a
// white-hot core, each flickering in its own time
const FLAMES = [
    { d: "M41 79C38 90 44 107 50 119C56 107 62 90 59 79Z", fill: "sheath", frames: { scaleY: [1, 1.1, 0.92, 1.06, 1], scaleX: [1, 1.06, 0.95, 1.03, 1], opacity: [0.75, 0.9, 0.65, 0.85, 0.75] }, duration: 0.5, delay: 0 },
    { d: "M43 79C41.5 88 46 99 50 108C54 99 58.5 88 57 79Z", fill: "flame", frames: { scaleY: [1, 0.92, 1.1, 1], scaleX: [1, 1.05, 0.96, 1], opacity: [0.95, 0.85, 1, 0.95] }, duration: 0.4, delay: 0.1 },
    { d: "M45.5 79C44.8 85 47.6 92 50 97C52.4 92 55.2 85 54.5 79Z", fill: "core", frames: { scaleY: [1, 1.14, 0.88, 1], scaleX: [1, 0.96, 1.05, 1], opacity: [1, 0.9, 1, 1] }, duration: 0.3, delay: 0.05 },
]
type FlameProps = Omit<(typeof FLAMES)[number], "fill"> & { fill: string }
const FROM_THE_ENGINE = { transformBox: "fill-box", transformOrigin: "50% 0%" } as const
const CalmFlame = ({ d, fill, ...loop }: FlameProps) => {
    const ref = useRef<SVGPathElement>(null)
    useCalmLoop(ref, { ...loop, mirror: true })
    return <path ref={ref} d={d} fill={fill} style={FROM_THE_ENGINE} />
}
const Flame = ({ d, fill, frames, duration, delay }: FlameProps) => (
    <motion.path d={d} fill={fill} animate={frames} transition={{ duration, delay, repeat: Infinity, repeatType: "reverse" }} style={FROM_THE_ENGINE} />
)
// The same flicker as the browser's own keyframes (app/globals.css), which it runs by
// itself: from here, each step had it go through the whole page again
const SteadyFlame = ({ d, fill, duration, delay, frames }: FlameProps) => (
    <path d={d} fill={fill} style={{ ...FROM_THE_ENGINE, opacity: frames.opacity[0], animation: `plume-${fill.slice(5, fill.indexOf("-"))} ${duration}s cubic-bezier(0.42, 0, 0.58, 1) ${delay}s infinite alternate` }} />
)

/** A rocket whose engine burns only while it's on the screen. */
export const LitRocket = (props: Omit<RocketIconProps, "isIgnited" | "calm" | "steady" | "ref">) => {
    const ref = useRef<SVGSVGElement>(null)
    // (16px ahead, for its glow: any further and the divider's rocket burnt on unseen above Contact)
    const seen = useInView(ref, { margin: "16px" })
    return <RocketIcon ref={ref} isIgnited={seen} steady {...props} />
}

// Each rocket names its own gradients: with shared ids every rocket on the page
// painted from the first one's, and when that one was hidden (display: none,
// like the top progress bar's on desktop) the rest lost their colour
export const RocketIcon = ({ isIgnited = false, calm = false, steady = false, ...props }: RocketIconProps) => {
    const uid = useId().replace(/:/g, "")
    const Fire = steady ? SteadyFlame : calm ? CalmFlame : Flame
    return (
        <motion.svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" fill="none" {...props}>
            {isIgnited && (
                <>
                    <defs>
                        <linearGradient id={`sheath-${uid}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#ffb15c" stopOpacity="0.85" />
                            <stop offset="0.45" stopColor="#ff7a2e" stopOpacity="0.45" />
                            <stop offset="1" stopColor="#ff5a1f" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id={`flame-${uid}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#fff1c9" />
                            <stop offset="0.5" stopColor="#ffc04d" stopOpacity="0.85" />
                            <stop offset="1" stopColor="#ff8a33" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id={`core-${uid}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#e6f3ff" />
                            <stop offset="0.6" stopColor="#ffffff" stopOpacity="0.9" />
                            <stop offset="1" stopColor="#fff3cf" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {FLAMES.map((f) => (
                        <Fire key={f.d} {...f} fill={`url(#${f.fill}-${uid})`} />
                    ))}
                </>
            )}
            {/* The rocket itself: modelled and path traced once, its engine's mouth at (50, 80) */}
            <image href="/hero/rocket.webp" width="100" height="120" />
        </motion.svg>
    )
}
