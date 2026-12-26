import { AU_KM, PROXIMA_KM } from "@/lib/light-mail";
import { haversineKm } from "@/lib/locate";
import { REGIONS } from "@/lib/trip";

// The solar system laid out over a town (app/neighbourhood): the Sun made as small as a
// football, say, and everything else as far off and as small as that makes it.

export const SUN_KM = 1_392_700;
export type Size = { id: string; name: string; metres: number };
/** What the Sun can be made. */
export const SIZES: Size[] = [
    { id: "marble", name: "a marble", metres: 0.016 },
    { id: "football", name: "a football", metres: 0.22 },
    { id: "car", name: "a car", metres: 4.4 },
    { id: "tower", name: "a ten-storey block", metres: 32 },
];

export type World = { name: string; au: number; km: number };
/** Each one's distance from the Sun, and how wide it is. */
export const WORLDS: World[] = [
    { name: "Mercury", au: 0.387, km: 4879 },
    { name: "Venus", au: 0.723, km: 12_104 },
    { name: "Earth", au: 1, km: 12_742 },
    { name: "Mars", au: 1.524, km: 6779 },
    { name: "Jupiter", au: 5.203, km: 139_820 },
    { name: "Saturn", au: 9.537, km: 116_460 },
    { name: "Uranus", au: 19.19, km: 50_724 },
    { name: "Neptune", au: 30.07, km: 49_244 },
];
const smaller = (size: Size) => size.metres / SUN_KM; // metres here for each km there
/** How far from the Sun, here, in metres. */
export const metresOut = (w: World, size: Size) => w.au * AU_KM * smaller(size);
/** How wide it is, here, in millimetres. */
export const wideMm = (w: Pick<World, "km">, size: Size) => w.km * smaller(size) * 1000;
/** How far the next star is, here, in km. */
export const nextStarKm = (size: Size) => (PROXIMA_KM * smaller(size)) / 1000;

const THINGS: [upTo: number, thing: string][] = [
    [0.15, "too small to see"],
    [0.6, "a speck of dust"],
    [1.3, "a grain of sand"],
    [3, "a mustard seed"],
    [6, "a peppercorn"],
    [11, "a chickpea"],
    [16, "a blueberry"],
    [21, "a grape"],
    [32, "a walnut"],
    [55, "a ping-pong ball"],
    [85, "a tennis ball"],
    [140, "an orange"],
    [260, "a football"],
    [420, "a beach ball"],
    [900, "a car tyre"],
    [1800, "a round dinner table"],
    [Infinity, "a van"],
];
export const likeThing = (mm: number) => THINGS.find(([most]) => mm <= most)![1];

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export function sayMetres(m: number) {
    if (m < 10) return `${m.toFixed(1)} m`;
    if (m < 1000) return `${whole.format(m < 100 ? m : Math.round(m / 10) * 10)} m`;
    return `${m < 20_000 ? (m / 1000).toFixed(1) : whole.format(m / 1000)} km`;
}
const WALK_M_MIN = 80;
/** How long it takes to walk there. */
export function sayWalk(m: number) {
    const min = m / WALK_M_MIN;
    if (m < 25) return `${Math.max(1, Math.round(m / 0.75))} steps away`;
    if (min < 1.5) return "a minute's walk";
    if (min < 60) return `${Math.round(min)} minutes' walk`;
    const h = min / 60;
    if (h < 10) return `${h < 1.25 ? "an hour's" : `${Math.round(h)} hours'`} walk`;
    return `${Math.round(h / 8)} days' walk`;
}

const MOON_KM = 384_400;
/** How far off the next star would be, from here, as people know distances. */
export function sayStar(km: number, from: { lat: number; lon: number }): string {
    if (km > 20_000) {
        const moons = km / MOON_KM;
        return moons < 0.95 ? `${Math.round(moons * 100)}% of the way to the Moon` : `${moons.toFixed(1)} times as far as the Moon`;
    }
    if (km < 700) return `${whole.format(Math.round(km / 10) * 10)} km away`;
    const cities = Object.values(REGIONS).map((r) => ({ name: r.name, km: haversineKm(from.lat, from.lon, r.lat, r.lon) }));
    const near = cities.sort((a, b) => Math.abs(a.km - km) - Math.abs(b.km - km))[0];
    return `${whole.format(Math.round(km / 50) * 50)} km away, ${Math.abs(near.km - km) < km * 0.08 ? "as far as" : near.km < km ? "farther than" : "not as far as"} ${near.name}`;
}

// ---- on a map (Web Mercator: the world is 1 wide, from its top left corner) --------------

export type Point = { x: number; y: number };
export type LatLon = { lat: number; lon: number };
const RAD = Math.PI / 180;
const ROUND_M = 40_075_016.686;
const RADIUS_M = 6_371_008.8;
export const TILE = 256;
const EDGE = 85.05112878; // the map has no poles

export function onMap({ lat, lon }: LatLon): Point {
    const s = Math.sin(Math.max(-EDGE, Math.min(EDGE, lat)) * RAD);
    return { x: lon / 360 + 0.5, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
}
export function offMap({ x, y }: Point): LatLon {
    return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD, lon: (x - 0.5) * 360 };
}
/** So far over the ground, that way (degrees round from east, as the planets go). */
export function outFrom({ lat, lon }: LatLon, metres: number, angle: number): LatLon {
    const [d, b, p] = [metres / RADIUS_M, (90 - angle) * RAD, lat * RAD];
    const to = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b));
    const by = Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(to));
    return { lat: to / RAD, lon: lon + by / RAD };
}
/** The zoom at which so many metres, there, are so many pixels. */
export const zoomFor = (metres: number, px: number, lat: number) => Math.log2((px * ROUND_M * Math.cos(lat * RAD)) / (metres * TILE));
