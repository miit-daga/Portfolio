import { placeOf, type Stop } from "@/lib/dig";

// What's buried in the shaft's walls (app/dig), each about where it could be found, or
// made; and where on the screen it is, from so far above it.

export type Find = {
    id: string;
    name: string;
    km: number;
    /** which way it is from the middle of the shaft, in degrees: 0 is right, 90 is down */
    way: number;
    says: string;
    photo: string;
};
export const FINDS: Find[] = [
    { id: "ammonite", name: "An ammonite", km: 1, way: 38, says: "It swam in the sea some 190 million years ago, sank into the mud, and the mud was buried and became rock. Its kind died out with the dinosaurs.", photo: "H. Zell, CC BY-SA 3.0" },
    { id: "gold", name: "Gold", km: 3.3, way: -42, says: "Hot water carried it up through cracks, and left it there. All the gold ever mined would make a cube about 22 metres on a side.", photo: "SilkTork, public domain" },
    { id: "garnet", name: "Garnets", km: 27, way: 48, says: "This was mud once. Buried deep enough, and squeezed and baked for millions of years, it grew garnets. What's in them tells how deep they were.", photo: "Didier Descouens, CC BY-SA 4.0" },
    { id: "diamond", name: "A diamond", km: 190, way: -34, says: "Plain carbon, like pencil lead, under the weight of 150 km of rock and more. This is the shape it grows in; the sparkle is cut later.", photo: "U.S. Geological Survey" },
    { id: "peridot", name: "Olivine", km: 350, way: 40, says: "The commonest thing there is down here: most of the rock from the crust to 410 km is this green mineral. Cut as a gem, it's called peridot.", photo: "Robert M. Lavinsky, CC BY-SA 3.0" },
    { id: "iron", name: "A piece of a core", km: 5400, way: -38, says: "Not ours, nobody has been there. It's a meteorite, from the middle of a small world that broke up. Its iron took millions of years to cool, and grew these crosses.", photo: "Aram Dulyan, public domain" },
];

export const LONG = 9; // shaft between two stops, its own half width being 1 (the shader's own figure)
const EYE = 1.15;
const [NEAR, FAR] = [0.85, 11];
export const BIG = 0.46; // of the shaft's half width

/** Null when it's behind, or too far down to see: else how far from the middle, in half heights of the screen, and how clear it is. */
export function seenFrom(stops: Stop[], find: Pick<Find, "km" | "way">, u: number) {
    const z = (placeOf(stops, find.km) - u) * LONG;
    if (z < NEAR || z > FAR) return null;
    const out = EYE / z;
    const way = (find.way * Math.PI) / 180;
    return { x: Math.cos(way) * out, y: Math.sin(way) * out, size: out * BIG, clear: Math.min(1, (FAR - z) / 4) };
}

/** Those that were passed by, to end a sentence with. */
export function sayMissed(found: string[]) {
    const names = FINDS.filter((f) => !found.includes(f.id)).map((f) => `${f.name.toLowerCase()} at ${new Intl.NumberFormat("en-US").format(f.km)} km`);
    return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
