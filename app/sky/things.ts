import { NAMES, LIGHT_KM_S, AU_KM, lasting, type Destination } from "@/lib/light-mail";
import { altOf, azOf, bodyAt, issAt, starAt, through, windOf, type BodyName, type SkyNow, type Turn, type V3 } from "@/lib/telescope";

// What there is to find in the sky (sky.tsx), where each is, and what's said of it.

export type Names = { stars: [name: string, ra: number, dec: number, mag: number, years: number | null][]; figures: { name: string; at: [number, number]; lines: number[][] }[] };
export type Star = Names["stars"][number];
export type Kind = "sun" | "moon" | "planet" | "station" | "star";
/** `lit`: how much of its face is; `km`, or for a star the years its light takes. */
export type Thing = { id: string; kind: Kind; v: V3; px: number; picture?: string; lit: number; km: number; years?: number | null; among?: string; /** pointed out, always */ marked?: boolean };

// how wide each is drawn (px): far bigger than they'd look, or there'd be nothing to see
const WIDE: Record<BodyName, number> = { Sun: 54, Moon: 44, Mercury: 13, Venus: 24, Mars: 20, Jupiter: 32, Saturn: 54, Uranus: 16, Neptune: 15, Pluto: 9 };
const pictureOf = (b: BodyName) => `/sky/${b.toLowerCase()}.webp`;
export const PICTURES = [...Object.keys(WIDE)].map((b) => pictureOf(b as BodyName));

/** Everything that can be found, where it is `hours` from when the sky was looked up. */
export function thingsAt(sky: SkyNow, turn: Turn, hours: number, { names, mark }: { names: Names | null; mark?: Star | null }): Thing[] {
    const bodies = sky.bodies.map((b): Thing => {
        const kind = b.name === "Sun" ? "sun" : b.name === "Moon" ? "moon" : "planet";
        return { id: b.name, kind, v: through(turn, bodyAt(b, hours)), px: WIDE[b.name], picture: pictureOf(b.name), lit: b.lit, km: b.km, among: b.among };
    });
    const station = issAt(sky.iss, hours * 3_600_000);
    const starOf = ([id, ra, dec, mag, years]: Star, marked = false): Thing => ({ id, kind: "star", v: through(turn, starAt(ra, dec)), px: 10 - mag, lit: 1, km: 0, years, marked });
    const stars = (names?.stars ?? []).filter((s) => s[0] !== mark?.[0]).map((s) => starOf(s));
    if (mark) stars.unshift(starOf(mark, true));
    return [...bodies, ...(station ? [{ id: "Space Station", kind: "station" as const, v: station.v, px: 9, lit: 1, km: station.km }] : []), ...stars];
}

const whole = new Intl.NumberFormat("en-US");
/** How far, as people say it: in km up to a few million, and past that in distances to the Sun. */
const far = (km: number) => (km < 5e6 ? `${whole.format(Math.round(km / (km < 1e4 ? 10 : 1000)) * (km < 1e4 ? 10 : 1000))} km` : `${(km / AU_KM).toFixed(1)} times as far as the Sun`);
export const calledOf = (t: Thing) => (t.kind === "station" ? "The Space Station" : t.kind === "sun" || t.kind === "moon" ? `The ${t.id}` : t.id);

/** Where it stands: "In the south-east, 40° up", or under the ground. */
export function whereabouts(t: Thing) {
    const [alt, wind] = [Math.round(altOf(t.v)), windOf(azOf(t.v))];
    if (alt < 0) return `Below the horizon, to the ${wind}: you're looking through the Earth`;
    return alt > 75 ? "Almost straight up" : `In the ${wind}, ${alt}° up`;
}

function starSaid(years: number | null | undefined, year: number) {
    if (!years) return "A star too far off for anyone to be sure how far.";
    const left = year - years;
    return `A star. The light you see set out ${whole.format(years)} years ago${left > 0 ? `, in about ${left}` : ""}.`;
}

/** What it is, in a sentence. */
export function said(t: Thing, year = new Date().getFullYear()): string {
    const light = lasting((t.km / LIGHT_KM_S) * 1000);
    if (t.kind === "star") return starSaid(t.years, year);
    if (t.kind === "station") return `People live on it. It's ${far(t.km)} from you, going 27,600 km an hour.`;
    if (t.kind === "sun") return `Its light took ${light} to get here.`;
    const lit = t.kind === "moon" ? `${Math.round(t.lit * 100)}% of its face is lit. ` : "";
    return `${lit}It's ${far(t.km)} away, in ${t.among}. You see it as it was ${light} ago.`;
}

/** Those a message can be sent to (app/lightspeed). */
export const canWriteTo = (t: Thing): Destination | null => {
    const id = t.id.toLowerCase();
    return id in NAMES ? (id as Destination) : null;
};
