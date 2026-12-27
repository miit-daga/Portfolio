import { arrowTo, dot } from "@/lib/globe-view";

// The last day's earthquakes (app/quakes), as the U.S. Geological Survey lists them, and
// how big a size really is.

export type Quake = { id: string; mag: number; place: string; t: number; lat: number; lon: number; /** how far down it began */ km: number };
type Feed = { features: { id: string; properties: { mag: number | null; place: string | null; time: number; type: string }; geometry: { coordinates: [number, number, number] } }[] };

export const FEED = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
/** Oldest first. (There are quarry blasts among them, and some nobody has put a size to.) */
export const readFeed = (feed: Feed): Quake[] =>
    feed.features
        .flatMap(({ id, properties: p, geometry: { coordinates: c } }) => (p.type === "earthquake" && p.mag !== null ? [{ id, mag: p.mag, place: p.place ?? "Somewhere at sea", t: p.time, lon: c[0], lat: c[1], km: Math.max(0, c[2]) }] : []))
        .sort((a, b) => a.t - b.t);

/** In joules (Gutenberg and Richter). */
export const energyOf = (mag: number) => 10 ** (4.8 + 1.5 * mag);
const [CAR, BOLT] = [580_000, 1e9]; // a car of 1.5 tonnes hitting a wall at 100 km/h; a bolt of lightning
const whole = new Intl.NumberFormat("en-US");
const near = (n: number) => {
    const by = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
    return Math.round(n / by) * by;
};
function many(n: number) {
    if (n >= 1e9) return `${whole.format(near(n / 1e8) / 10)} billion`;
    return n >= 1e6 ? `${whole.format(near(n / 1e5) / 10)} million` : whole.format(near(n));
}
/** What else lets go of as much. */
export function sayEnergy(mag: number) {
    const e = energyOf(mag);
    if (e < CAR * 0.75) return "less than a car hitting a wall";
    if (e < BOLT) {
        const n = near(e / CAR);
        return n <= 1 ? "a car hitting a wall at 100 km/h" : `${whole.format(n)} cars hitting a wall at 100 km/h`;
    }
    const n = near(e / BOLT);
    return n <= 1 ? "a bolt of lightning" : `${many(e / BOLT)} bolts of lightning`;
}
/** What one that size does, close to where it begins. */
export function sayFelt(mag: number) {
    if (mag < 2) return "Nobody feels one this size. Only instruments do.";
    if (mag < 3) return "Someone sitting still, right on top of it, might notice.";
    if (mag < 4) return "It's felt indoors, like a lorry going by.";
    if (mag < 5) return "Windows rattle, and hanging lamps swing.";
    if (mag < 6) return "Things fall off shelves, and weak walls crack.";
    if (mag < 7) return "It can bring down houses that weren't built for it.";
    if (mag < 8) return "It can wreck a city.";
    return mag < 9 ? "It can wreck a whole coast. One this size comes about once a year." : "As big as they get. Only five of these have been measured since 1900.";
}

/** How far apart two places are, in degrees round the Earth. */
export const degreesApart = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => (Math.acos(Math.max(-1, Math.min(1, dot(arrowTo(a), arrowTo(b))))) * 180) / Math.PI;

export function sayAgo(ms: number) {
    const min = Math.round(ms / 60_000);
    if (min < 1) return "just now";
    if (min < 60) return `${min} min ago`;
    const h = Math.floor(min / 60);
    return min % 60 < 8 || h > 5 ? `${Math.round(min / 60)} h ago` : `${h} h ${min % 60} min ago`;
}
