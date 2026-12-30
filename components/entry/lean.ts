import { useRef } from "react"
import { useMotionValue, useSpring } from "framer-motion"

const SPRING = { stiffness: 900, damping: 50 }

/** ENTER leans toward the pointer and springs back: MagneticWrapper's "follow" spring, for an
 *  `m.div`, so this first screen doesn't pull in the full motion bundle. It holds still once
 *  the visitor has gone in (`held`). */
export function useLean(on: boolean, held: boolean) {
    const ref = useRef<HTMLDivElement>(null)
    const centre = useRef<{ x: number; y: number } | null>(null)
    const pullX = useMotionValue(0)
    const pullY = useMotionValue(0)
    const x = useSpring(pullX, SPRING)
    const y = useSpring(pullY, SPRING)
    const onMouseMove = (e: React.MouseEvent) => {
        if (!on || held || !ref.current) return
        if (!centre.current) {
            const r = ref.current.getBoundingClientRect()
            centre.current = { x: r.left + r.width / 2 - x.get(), y: r.top + r.height / 2 - y.get() }
        }
        pullX.set((e.clientX - centre.current.x) * 0.3)
        pullY.set((e.clientY - centre.current.y) * 0.3)
    }
    const onMouseLeave = () => {
        if (held) return
        centre.current = null
        pullX.set(0)
        pullY.set(0)
    }
    return { ref, onMouseMove, onMouseLeave, style: { x, y } }
}
