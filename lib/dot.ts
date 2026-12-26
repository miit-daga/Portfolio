// Into one dot of a screen (app/dot): how wide each thing on the way is, and what's said of
// it. Widths are in metres.

export const HAIR = 75e-6;
/** The photographs, and how much ground each covers (from its own scale bar, or from what's in it: a red cell is 7.5 µm across, a coronavirus with its spikes about 120 nm, and the ridges on gold are 1.44 nm apart). */
export const PHOTOS = { hair: 178e-6, blood: 30e-6, coli: 5.95e-6, virus: 460e-9, gold: 10e-9 } as const;
export const ATOM = 2.88e-10; // a gold atom, from one to the next
export const NUCLEUS = 1.4e-14; // and its nucleus
export const PROTON = 1.7e-15;
const INDIA = 2_933_000; // from west to east

/** How wide a dot is on this screen, about: browsers don't say, but it goes by what kind of screen it is. */
export function dotWidth(dpr: number, coarse: boolean) {
    if (coarse) return dpr >= 3 ? 55e-6 : 78e-6;
    return dpr >= 2 ? 1e-4 : 2.5e-4;
}

export type Stop = { name: string; says: string; /** how much is in view */ view: number; /** how wide the thing is */ wide: number };
export function stopsFor(dot: number): Stop[] {
    return [
        { name: "", says: "", view: dot * 260, wide: dot },
        { name: "One dot", says: "It isn't a dot: it's three lamps, red, green and blue, too small and too close to tell apart. Every colour you've ever seen on a screen was these three, turned up or down.", view: dot * 2.4, wide: dot },
        { name: "A hair", says: `One of your own, fallen across the glass. ${HAIR > dot * 1.2 ? "It's wider than the dot." : HAIR > dot * 0.6 ? "It's nearly as wide as the dot." : "Three would fit side by side on the dot."}`, view: 1.6e-4, wide: HAIR },
        { name: "Blood", says: "Each of the smooth ones is a red cell. You have some 25 trillion of them, and make two million more every second.", view: 2.3e-5, wide: 7.5e-6 },
        { name: "Bacteria", says: "These are on your screen now, or something like them. Given food and warmth, one of them can be two in twenty minutes.", view: 4.6e-6, wide: 2e-6 },
        { name: "A virus", says: "This is the one that stopped the world in 2020. A line of eight hundred would just reach across a hair.", view: 2.8e-7, wide: 1e-7 },
        { name: "Atoms", says: "This is a photograph too, of gold like that on the contacts behind your screen. It was felt, not seen, by a needle one atom sharp. The grain in it is single atoms.", view: 6e-9, wide: ATOM },
        { name: "One atom", says: "Nobody can photograph the inside. It's a haze of 79 electrons, each not in one place but here and there, more often where it's thick.", view: 4.6e-10, wide: ATOM },
        { name: "Nothing", says: "Keep going. There's nothing here, and there will be nothing for a long way yet. This is what everything solid is mostly made of.", view: 1.2e-12, wide: ATOM },
        { name: "The nucleus", says: "79 protons and 118 neutrons. Nearly all the gold's weight is in here, in a speck twenty thousand times narrower than the atom.", view: 2.4e-14, wide: NUCLEUS },
        { name: "One proton", says: "Three quarks, held so hard that nobody has ever got one out. As far as anyone can tell, a quark has no size at all. This is where knowing stops.", view: 2.6e-15, wide: PROTON },
    ];
}

/** How fast it goes in at a stop, so that it neither jerks there nor comes back out: gently between a slow stretch and a quick one (Fritsch and Carlson's way). */
function speedAt(depth: number[], i: number) {
    const [before, after] = [depth[i] - depth[i - 1], depth[i + 1] - depth[i]];
    if (Number.isNaN(before)) return after;
    if (Number.isNaN(after)) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
}
/** How much is in view so far along the way: by how many times it grows, not by how much, and with no change of pace that can be felt. */
export function viewAt(stops: Stop[], u: number) {
    const depth = stops.map((s) => Math.log(s.view));
    const i = Math.max(0, Math.min(stops.length - 2, Math.floor(u)));
    const k = Math.max(0, Math.min(1, u - i));
    const [a, b, from, to] = [depth[i], depth[i + 1], speedAt(depth, i), speedAt(depth, i + 1)];
    return Math.exp(a * (1 + 2 * k) * (1 - k) ** 2 + from * k * (1 - k) ** 2 + b * k * k * (3 - 2 * k) + to * k * k * (k - 1));
}

const UNITS: [from: number, name: string][] = [[1, "m"], [1e-3, "mm"], [1e-6, "µm"], [1e-9, "nm"], [1e-12, "pm"], [1e-15, "fm"]];
/** A length, in the unit that suits it. */
export function sayWidth(m: number) {
    const [size, name] = UNITS.find(([from]) => m >= from * 0.9995) ?? UNITS[UNITS.length - 1];
    const n = m / size;
    return `${n >= 100 ? Math.round(n / 10) * 10 : n >= 10 ? Math.round(n) : Number(n.toFixed(1))} ${name}`;
}
/** How big it would be, if the dot were as wide as India. */
export function asIndia(wide: number, dot: number) {
    const m = (wide / dot) * INDIA;
    if (m >= 950) return `${new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 }).format(m / 1000)} km`;
    if (m >= 1) return `${new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 }).format(m)} m`;
    return m >= 0.01 ? `${Math.round(m * 100)} cm` : m >= 0.001 ? `${(m * 1000).toFixed(0)} mm` : `${(m * 1000).toFixed(2)} mm`;
}
/** A round length to measure by, about a fifth of what's in view. */
export function measure(view: number) {
    const ten = 10 ** Math.floor(Math.log10(view * 0.3));
    return ([5, 2, 1].find((n) => n * ten <= view * 0.3) ?? 1) * ten;
}

/** Where the 197 are in the nucleus: packed in a ball, a proton's width apart, in a nucleus's half-widths. The first 79 told are protons, spread among the rest. */
export function packNucleus(random: () => number) {
    const all: { x: number; y: number; z: number; proton: boolean }[] = [];
    const near = 1.7 / 197 ** (1 / 3); // as close as they'll go
    for (let tries = 0; all.length < 197; tries++) {
        const [a, c, r] = [random() * Math.PI * 2, random() * 2 - 1, Math.cbrt(random()) * 0.92];
        const s = Math.sqrt(1 - c * c) * r;
        const p = { x: Math.cos(a) * s, y: Math.sin(a) * s, z: c * r };
        // (it gets harder to find room, so in time a tighter fit will do)
        const room = near * Math.max(0.55, 0.92 - tries / 40_000);
        if (all.every((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > room)) all.push({ ...p, proton: false });
    }
    all.forEach((n, i) => (n.proton = Math.floor(((i + 1) * 79) / 197) > Math.floor((i * 79) / 197)));
    return all.sort((a, b) => a.z - b.z);
}
