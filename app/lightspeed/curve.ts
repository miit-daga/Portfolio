import type { Destination } from "@/lib/light-mail";

// The way out (scene.tsx): a curve from the Earth, low on the left, up and away to the
// nearest star, high on the right; what's along it smaller the farther it is.
// Everything's in hundredths of the scene's width and height.

type Pt = [number, number];
const WIDE: Pt[] = [[12, 84], [38, 56], [62, 44], [96, 14]];
const TALL: Pt[] = [[30, 92], [58, 62], [52, 40], [80, 9]];

export const isTall = (w: number, h: number) => w < 720 || w / h < 0.9;

/** Where on the scene the point `u` of the way along is (0 the Earth, 1 the star). */
export function pointAt(u: number, tall: boolean): Pt {
    const [a, b, c, d] = tall ? TALL : WIDE;
    const v = 1 - u;
    return [0, 1].map((k) => v ** 3 * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u ** 3 * d[k]) as Pt;
}

type Side = "above" | "below" | "left" | "right";
/**
 * What's drawn along the way: how wide (px, on a wide screen), how far off the line (px),
 * and where its name goes, there and on a narrow one. Mercury, Venus and Mars take turns
 * at being the nearest and can be almost equally far, so they keep to their own sides.
 */
export const SIGHTS: { id: Destination; label: string; size: number; off?: number; name: Side; tall: Side }[] = [
    { id: "moon", label: "Moon", size: 58, name: "below", tall: "right" },
    { id: "venus", label: "Venus", size: 36, off: -56, name: "above", tall: "left" },
    { id: "mars", label: "Mars", size: 30, name: "right", tall: "below" },
    { id: "mercury", label: "Mercury", size: 24, off: 56, name: "below", tall: "right" },
    { id: "jupiter", label: "Jupiter", size: 56, off: 62, name: "below", tall: "right" },
    { id: "saturn", label: "Saturn", size: 84, name: "above", tall: "left" },
    { id: "uranus", label: "Uranus", size: 32, off: 44, name: "below", tall: "right" },
    { id: "neptune", label: "Neptune", size: 28, off: -44, name: "above", tall: "left" },
    { id: "pluto", label: "Pluto", size: 15, name: "above", tall: "right" },
    { id: "voyager", label: "Voyager 1", size: 0, name: "below", tall: "right" },
    { id: "proxima", label: "Proxima Centauri", size: 0, name: "below", tall: "left" },
];

/** How far to the side something stands, across and down. */
export const aside = (off: number, tall: boolean): Pt => (tall ? [off * 0.85, off * 0.4] : [off * 0.45, off]);
const OFF = new Map(SIGHTS.map((s) => [s.id, s.off ?? 0]));

/** How much a message has turned off the line toward where it's going, near its end (px). */
export function turning(to: Destination, done: number, tall: boolean): Pt {
    const t = Math.max(0, Math.min(1, (done - 0.86) / 0.14));
    const k = t * t * (3 - 2 * t);
    return aside(OFF.get(to) ?? 0, tall).map((v) => v * k) as Pt;
}
