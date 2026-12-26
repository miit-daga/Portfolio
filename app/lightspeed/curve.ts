import { along, squeeze, type Destination, type Places } from "@/lib/light-mail";

// The two ways from the Earth (scene.tsx), as the planets really lie: in toward the Sun,
// to the left, where Venus and Mercury are; and out, up and away to the right, past the
// Moon and Mars to the nearest star. What's along them smaller the farther it is.
// Everything's in hundredths of the scene's width and height.

export type Pt = [number, number];
type Way = "in" | "out";
const CURVES: Record<Way, { wide: Pt[]; tall: Pt[] }> = {
    out: { wide: [[36, 86], [48, 52], [57, 32], [96, 12]], tall: [[60, 84], [76, 60], [56, 40], [82, 9]] },
    in: { wide: [[33, 84], [24, 70], [14, 66], [1, 62]], tall: [[46, 86], [32, 74], [16, 68], [-2, 61]] },
};
/** Where the Earth's middle is, and how wide it is. */
export const EARTH = { wide: { left: "34%", top: "93%", width: "min(24vw, 39vh)" }, tall: { left: "50%", top: "93%", width: "34vw" } };

export const isTall = (w: number, h: number) => w < 720 || w / h < 0.9;

/** The point `u` of the way along one of them (0 the Earth, 1 its end). */
export function pointAt(way: Way, u: number, tall: boolean): Pt {
    const [a, b, c, d] = CURVES[way][tall ? "tall" : "wide"];
    const v = 1 - u;
    return [0, 1].map((k) => v ** 3 * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u ** 3 * d[k]) as Pt;
}

// Inward, each keeps its own place, in the Sun's order: seen from the Earth, Mercury and
// Venus pass each other, and go behind the Sun, several times a year
const INWARD: Partial<Record<Destination | "sun", number>> = { venus: 0.42, mercury: 0.68, sun: 1 };
export const wayTo = (to: Destination | "sun"): Way => (to in INWARD ? "in" : "out");

/** How far along its way something is, `km` from the Earth and bound for `to`. */
export function progress(to: Destination, km: number, places: Places) {
    const spot = INWARD[to];
    return spot === undefined ? along(km, places.voyager) : (spot * squeeze(km)) / squeeze(places[to]);
}

type Side = "above" | "below" | "left" | "right";
type Sight = { id: Destination | "sun"; label: string; size: number; off?: number; name: Side; tall: Side };
/**
 * What's drawn along the ways: how wide (px, on a wide screen), how far off the line (px),
 * and where its name goes, there and on a narrow one. (The Sun needs none.)
 */
export const SIGHTS: Sight[] = [
    { id: "sun", label: "", size: 210, name: "above", tall: "above" },
    { id: "mercury", label: "Mercury", size: 24, name: "below", tall: "below" },
    { id: "venus", label: "Venus", size: 38, name: "above", tall: "above" },
    { id: "moon", label: "Moon", size: 50, name: "right", tall: "right" },
    { id: "mars", label: "Mars", size: 32, name: "above", tall: "left" },
    { id: "jupiter", label: "Jupiter", size: 58, off: 58, name: "below", tall: "right" },
    { id: "saturn", label: "Saturn", size: 84, name: "above", tall: "left" },
    { id: "uranus", label: "Uranus", size: 32, off: 44, name: "below", tall: "right" },
    { id: "neptune", label: "Neptune", size: 28, off: -44, name: "above", tall: "left" },
    { id: "pluto", label: "Pluto", size: 15, name: "above", tall: "right" },
    { id: "voyager", label: "Voyager 1", size: 0, name: "below", tall: "right" },
    { id: "proxima", label: "Proxima Centauri", size: 0, name: "below", tall: "left" },
];
/** Where one of them is on its way. */
export const spotOf = (id: Sight["id"], places: Places) => INWARD[id] ?? progress(id as Destination, places[id as Destination], places);

/** How far to the side something stands, across and down. */
export const aside = (off: number, tall: boolean): Pt => (tall ? [off * 0.85, off * 0.4] : [off * 0.45, off]);
const OFF = new Map(SIGHTS.map((s) => [s.id, s.off ?? 0]));

/** How much a message has turned off the line toward where it's going, near its end (px). */
export function turning(to: Destination, done: number, tall: boolean): Pt {
    const t = Math.max(0, Math.min(1, (done - 0.86) / 0.14));
    const k = t * t * (3 - 2 * t);
    return aside(OFF.get(to) ?? 0, tall).map((v) => v * k) as Pt;
}
