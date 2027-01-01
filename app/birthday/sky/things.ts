import { BODIES, bodyAt, starAt, through, type BodyName, type SkyNow, type Turn, type V3 } from "@/lib/telescope";

// What there is in the sky, and where each is.

export type Names = { stars: [name: string, ra: number, dec: number, mag: number, years: number | null][]; figures: { name: string; at: [number, number]; lines: number[][] }[] };
export type Star = Names["stars"][number];
type Kind = "sun" | "moon" | "planet" | "star";
/** `lit`: how much of its face is. */
export type Thing = { id: string; kind: Kind; v: V3; px: number; picture?: string; lit: number; /** pointed out, always */ marked?: boolean };

// how wide each is drawn (px): far bigger than they'd look, or there'd be nothing to see
const WIDE: Record<BodyName, number> = { Sun: 54, Moon: 44, Mercury: 13, Venus: 24, Mars: 20, Jupiter: 32, Saturn: 54, Uranus: 16, Neptune: 15, Pluto: 9 };
const pictureOf = (b: BodyName) => `/sky/${b.toLowerCase()}.webp`;
export const PICTURES = BODIES.map(pictureOf);

/** Everything that's drawn, where it is `hours` from when the sky was looked up. */
export function thingsAt(sky: SkyNow, turn: Turn, hours: number, { names, mark }: { names: Names | null; mark?: Star | null }): Thing[] {
    const bodies = sky.bodies.map((b): Thing => {
        const kind = b.name === "Sun" ? "sun" : b.name === "Moon" ? "moon" : "planet";
        return { id: b.name, kind, v: through(turn, bodyAt(b, hours)), px: WIDE[b.name], picture: pictureOf(b.name), lit: b.lit };
    });
    const starOf = ([id, ra, dec, mag]: Star, marked = false): Thing => ({ id, kind: "star", v: through(turn, starAt(ra, dec)), px: 10 - mag, lit: 1, marked });
    const stars = (names?.stars ?? []).filter((s) => s[0] !== mark?.[0]).map((s) => starOf(s));
    if (mark) stars.unshift(starOf(mark, true));
    return [...bodies, ...stars];
}
