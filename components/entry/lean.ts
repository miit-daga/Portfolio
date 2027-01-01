import { useRef } from "react"
import { useMotionValue, useSpring } from "framer-motion"

// A "follow" spring (no overshoot, no lag)
const SPRING = { stiffness: 900, damping: 50 }

/** A lean toward the pointer and a spring back, for ENTER and MagneticWrapper. It gives back
 *  motion values and plain handlers, so the entry screen doesn't pull in the full motion bundle.
 *  `on` is false when motion isn't wanted; `held` freezes it where it is (once the visitor has
 *  gone in). The resting centre is measured once per visit of the pointer. */
export function useLean(strength: number, on: boolean, held = false) {
    const ref = useRef<HTMLDivElement>(null)
    const centre = useRef<{ x: number; y: number } | null>(null)
    const pullX = useMotionValue(0)
    const pullY = useMotionValue(0)
    const x = useSpring(pullX, SPRING)
    const y = useSpring(pullY, SPRING)
    const onMouseEnter = () => {
        centre.current = null
    }
    const onMouseMove = (e: React.MouseEvent) => {
        if (!on || held || !ref.current) return
        if (!centre.current) {
            // (the rect includes the current pull; take it off to get the resting centre)
            const r = ref.current.getBoundingClientRect()
            centre.current = { x: r.left + r.width / 2 - x.get(), y: r.top + r.height / 2 - y.get() }
        }
        pullX.set((e.clientX - centre.current.x) * strength)
        pullY.set((e.clientY - centre.current.y) * strength)
    }
    const onMouseLeave = () => {
        if (held) return
        centre.current = null
        pullX.set(0)
        pullY.set(0)
    }
    return { ref, onMouseEnter, onMouseMove, onMouseLeave, style: { x, y } }
}
