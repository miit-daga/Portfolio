"use client";
import { memo, type CSSProperties } from "react";

// A hitchhiker clinging to the back-to-top rocket: the page's little alien, or
// a pocket-sized copy of the hero's astronaut. Sizes are for a rocket 34 wide;
// `scale` fits them to a larger one.

export type RiderKind = "alien" | "astronaut";

const PICTURE: Record<RiderKind, { src: string; w: number; h: number }> = {
    alien: { src: "/hero/alien-small.webp", w: 5.5, h: 21 },
    astronaut: { src: "/hero/astronaut.webp", w: 18, h: 22.5 },
};

/** Where a rider clings, relative to the rocket box's top-left. */
export const RIDER_SPOT: Record<RiderKind, { left: number; top: number; rotate: number }> = {
    // Holding on to the right side
    alien: { left: 21, top: 9, rotate: 14 },
    // Hugging the left side, leaning in
    astronaut: { left: -1, top: 6, rotate: -14 },
};

export const Rider = memo(function Rider({ kind, scale = 1 }: { kind: RiderKind; scale?: number }) {
    const { src, w, h } = PICTURE[kind];
    // eslint-disable-next-line @next/next/no-img-element -- a few KB, and tiny
    return <img src={src} alt="" draggable={false} className="block max-w-none" style={{ width: w * scale, height: h * scale }} />;
});

/** A rider in its place on the rocket. */
export function RiderOn({ kind, scale = 1 }: { kind: RiderKind; scale?: number }) {
    const { left, top, rotate } = RIDER_SPOT[kind];
    const style: CSSProperties = { left: left * scale, top: top * scale, transform: `rotate(${rotate}deg)` };
    return (
        <div className="absolute" style={style}>
            <Rider kind={kind} scale={scale} />
        </div>
    );
}
