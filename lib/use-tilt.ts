import type { MouseEvent } from "react";
import { useMotionValue, useSpring, useTransform, type SpringOptions } from "framer-motion";

/**
 * A card leaning towards the pointer: up to `degX` degrees up and down, `degY` side to side.
 * `x` and `y` are the sprung pointer position, -0.5 to 0.5 across the element.
 */
export function useTilt(degX: number, degY: number, spring?: SpringOptions) {
    const rawX = useMotionValue(0);
    const rawY = useMotionValue(0);
    const x = useSpring(rawX, spring);
    const y = useSpring(rawY, spring);
    const rotateX = useTransform(y, [-0.5, 0.5], [`${degX}deg`, `${-degX}deg`]);
    const rotateY = useTransform(x, [-0.5, 0.5], [`${-degY}deg`, `${degY}deg`]);
    const onMouseMove = (e: MouseEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        rawX.set((e.clientX - r.left) / r.width - 0.5);
        rawY.set((e.clientY - r.top) / r.height - 0.5);
    };
    const onMouseLeave = () => {
        rawX.set(0);
        rawY.set(0);
    };
    return { rotateX, rotateY, x, y, onMouseMove, onMouseLeave };
}
