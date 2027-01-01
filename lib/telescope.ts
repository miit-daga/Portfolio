// Which way things are in the sky, and which way a phone points (app/birthday). Directions are
// [east, north, up] from where someone stands; places among the stars, right ascension and
// declination in degrees (of the year 2000).

export type V3 = [number, number, number];
/** Three rows, turning a place among the stars into a direction from where someone stands. */
export type Turn = [V3, V3, V3];
/** Which way a view is turned: to its right, to its top, and ahead. */
export type Basis = { right: V3; up: V3; ahead: V3 };
/** A phone's own account of how it's held (degrees). */
export type Held = { alpha: number; beta: number; gamma: number };

const RAD = Math.PI / 180;
const SIDEREAL = 15.041_068_6; // degrees the sky turns in an hour

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function unit([x, y, z]: V3): V3 {
    const n = Math.hypot(x, y, z) || 1;
    return [x / n, y / n, z / n];
}
/** Partway from one to another. */
export const partway = (a: V3, b: V3, k: number): V3 => unit([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
/** How far apart two directions are, in degrees. */
export const apart = (a: V3, b: V3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / RAD;

export function starAt(ra: number, dec: number): V3 {
    const [a, d] = [ra * RAD, dec * RAD];
    return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}
export const through = (t: Turn, v: V3): V3 => [dot(t[0], v), dot(t[1], v), dot(t[2], v)];
/** The same turn, some hours on: the sky has gone round the pole meanwhile. */
export function later(t: Turn, hours: number): Turn {
    const a = SIDEREAL * hours * RAD;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const on = ([x, y, z]: V3): V3 => [x * c - y * s, x * s + y * c, z];
    return [on(t[0]), on(t[1]), on(t[2])];
}

/** A direction by compass (from north, through east) and height, in degrees. */
export function toward(az: number, alt: number): V3 {
    const [a, h] = [az * RAD, alt * RAD];
    return [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)];
}
export const azOf = (v: V3) => (Math.atan2(v[0], v[1]) / RAD + 360) % 360;
export const altOf = (v: V3) => Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD;
/** From one bearing to another the short way, -180 to 180. */
export const shortWay = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

const WINDS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
/** The compass point nearest a bearing (degrees from north, through east). */
export const windOf = (az: number) => WINDS[Math.round((((az % 360) + 360) % 360) / 45) % 8];

/** A view held level, looking that way. */
export function levelAt(az: number, alt: number): Basis {
    const ahead = toward(az, alt);
    const right: V3 = [Math.cos(az * RAD), -Math.sin(az * RAD), 0];
    return { right, up: cross(right, ahead), ahead };
}

/** What a phone held so has behind it, as its screen shows it (`screen`: how far that's turned; `turn`: what its compass is off by). */
export function behind({ alpha, beta, gamma }: Held, screen: number, turn: number): Basis {
    const [a, b, g] = [(alpha + turn) * RAD, beta * RAD, gamma * RAD];
    const [ca, sa, cb, sb, cg, sg] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(g), Math.sin(g)];
    const x: V3 = [ca * cg - sa * sb * sg, cg * sa + ca * sb * sg, -cb * sg];
    const y: V3 = [-cb * sa, ca * cb, sb];
    const z: V3 = [cg * sa * sb + ca * sg, sa * sg - ca * cg * sb, cb * cg];
    const [c, s] = [Math.cos(screen * RAD), Math.sin(screen * RAD)];
    const mix = (k: number, l: number): V3 => [x[0] * k + y[0] * l, x[1] * k + y[1] * l, x[2] * k + y[2] * l];
    return { right: mix(c, -s), up: mix(s, c), ahead: [-z[0], -z[1], -z[2]] };
}

/** Eases one view toward another, which steadies a hand. */
export function steadied(from: Basis, to: Basis, k: number): Basis {
    const ahead = partway(from.ahead, to.ahead, k);
    const right = unit(cross(ahead, partway(from.up, to.up, k)));
    return { right, up: cross(right, ahead), ahead };
}

export type View = { w: number; h: number; /** from its middle to its top, as a slope */ slope: number };
/** Where on the screen a direction is; `front` is how much it's ahead rather than behind. */
export function onScreen(v: V3, b: Basis, { w, h, slope }: View) {
    const front = dot(v, b.ahead);
    const k = h / 2 / slope / (Math.abs(front) || 1e-6);
    return { x: w / 2 + dot(v, b.right) * k, y: h / 2 - dot(v, b.up) * k, front };
}

/** Which way on the screen to turn toward something, in radians from its right, downward. */
export const wayTo = (v: V3, b: Basis) => Math.atan2(-dot(v, b.up), dot(v, b.right));

// ---- what's up there --------------------------------------------------------------------

export const BODIES = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"] as const;
export type BodyName = (typeof BODIES)[number];
/** `now` and `later`: where it is among the stars, and where a day on; `lit`: how much of its face is. */
export type Body = { name: BodyName; now: [ra: number, dec: number]; later: [ra: number, dec: number]; km: number; lit: number; among: string };
export type SkyNow = {
    at: number;
    city: string | null;
    turn: Turn;
    bodies: Body[];
    /** the Space Station: compass, height and distance (km), every so many ms from `at` */
    iss: { every: number; track: [az: number, alt: number, km: number][] } | null;
};

export const bodyAt = (b: Body, hours: number) => partway(starAt(...b.now), starAt(...b.later), hours / 24);
/** Where the Station is, `ms` after the track begins; null once it's past the end. */
export function issAt(iss: SkyNow["iss"], ms: number) {
    const i = Math.floor(ms / (iss?.every ?? 1));
    const [a, b] = [iss?.track[i], iss?.track[i + 1]];
    if (!a || !b || !iss) return null;
    const k = ms / iss.every - i;
    return { v: partway(toward(a[0], a[1]), toward(b[0], b[1]), k), km: a[2] + (b[2] - a[2]) * k };
}
