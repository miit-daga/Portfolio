// The star visitors keep alive (app/star): anyone who comes to the site feeds it, once a
// day each. It grows with every one, and if nobody comes for three days it goes out, the
// way a star of its size does; whoever comes next lights another. Worked out the same way
// by the server, which keeps it (app/api/star), and by the page.

export const LIFE_MS = 3 * 86_400_000;
const FAILING_MS = 86_400_000; // its last day: it swells, reddens and flickers

export type Star = { n: number; born: number; fed: number; last: number };
export type End = "white dwarf" | "neutron star" | "black hole";
export type Dead = { n: number; born: number; died: number; fed: number; end: End };
/** The star as Redis has it, its fields and values in turn; null if there's none, or it's damaged. */
export function readStar(flat: string[] | null): Star | null {
    const of = (name: string) => Number(flat?.[flat.indexOf(name) + 1]);
    if (!flat?.length || !["n", "born", "fed", "last"].every((f) => flat.includes(f) && Number.isFinite(of(f)))) return null;
    return { n: of("n"), born: of("born"), fed: of("fed"), last: of("last") };
}
export type StarNow = { now: number; star: Star | null; dead: Dead[]; /** what this visit did */ did: "lit" | "fed" | "already" | null };

export const diesAt = (s: Star) => s.last + LIFE_MS;
export const isOut = (s: Star, now: number) => now >= diesAt(s);
/** 0 while it's well fed, up to 1 as it's about to go out. */
export const failing = (s: Star, now: number) => Math.max(0, Math.min(1, 1 - (diesAt(s) - now) / FAILING_MS));

type Rgb = [number, number, number];
type Kind = { from: number; name: string; kelvin: number; size: number; /** its light, as pictures show such stars: deeper than the eye would see it */ glow: Rgb };
// What it is by how many have fed it: hotter, and bigger, the more it has been given
const KINDS: Kind[] = [
    { from: 0, name: "red dwarf", kelvin: 3100, size: 0.5, glow: [1, 0.24, 0.05] },
    { from: 8, name: "orange star", kelvin: 4500, size: 0.6, glow: [1, 0.42, 0.11] },
    { from: 25, name: "yellow star, like the Sun", kelvin: 5800, size: 0.7, glow: [1, 0.68, 0.24] },
    { from: 75, name: "white star", kelvin: 8200, size: 0.8, glow: [0.9, 0.92, 1] },
    { from: 200, name: "blue star", kelvin: 14_000, size: 0.9, glow: [0.4, 0.6, 1] },
    { from: 600, name: "blue giant", kelvin: 24_000, size: 1, glow: [0.24, 0.44, 1] },
];
export function kindOf(fed: number) {
    const i = KINDS.findLastIndex((k) => fed >= k.from);
    const [k, next] = [KINDS[i], KINDS[i + 1] ?? null];
    // (easing toward the next, so each visitor changes it a little)
    const on = next ? (fed - k.from) / (next.from - k.from) : 0;
    const glow = k.glow.map((v, c) => v + (next ? (next.glow[c] - v) * on * 0.8 : 0)) as Rgb;
    return { name: k.name, glow, kelvin: k.kelvin + (next ? (next.kelvin - k.kelvin) * on * 0.8 : 0), size: k.size + (next ? (next.size - k.size) * on : 0), next: next && { name: next.name, more: next.from - fed } };
}

/** What a star that was fed by so many leaves behind. */
export const endOf = (fed: number): End => (fed >= 600 ? "black hole" : fed >= 200 ? "neutron star" : "white dwarf");
export const buried = (s: Star): Dead => ({ n: s.n, born: s.born, died: diesAt(s), fed: s.fed, end: endOf(s.fed) });
