import * as A from "astronomy-engine";

// What the ground station's dish (components/ui/ground-station.tsx) can turn to: a few
// spacecraft and worlds, and where each really is in the sky over Kolkata, or over
// anywhere else, at a moment.

export type Look = { /** degrees round from north, by east */ az: number; /** degrees up from the horizon */ el: number; km: number };
export type Target = { id: string; name: string; look: (at: Date) => Look | null };

const RAD = Math.PI / 180;
export type Spot = { lat: number; lon: number };
export const KOLKATA: Spot = { lat: 22.57, lon: 88.36 };
const EARTH_KM = 6371;

/** Which way to look from one place for something over another, so high up. */
export function lookFrom(from: { lat: number; lon: number }, over: { lat: number; lon: number }, high: number): Look {
    const point = (p: { lat: number; lon: number }, r: number) => [r * Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD), r * Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), r * Math.sin(p.lat * RAD)];
    const [a, b] = [point(from, EARTH_KM), point(over, EARTH_KM + high)];
    const d = b.map((v, i) => v - a[i]);
    const km = Math.hypot(...d);
    const along = (v: number[]) => v.reduce((s, x, i) => s + x * d[i], 0) / (km || 1);
    const [la, lo] = [from.lat * RAD, from.lon * RAD];
    const up = along([Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]);
    const north = along([-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)]);
    const east = along([-Math.sin(lo), Math.cos(lo), 0]);
    return { az: (Math.atan2(east, north) / RAD + 360) % 360, el: Math.asin(Math.max(-1, Math.min(1, up))) / RAD, km };
}

/** Which way a place lies along the ground, and how far. */
export function towards(from: { lat: number; lon: number }, to: { lat: number; lon: number }) {
    const { az } = lookFrom(from, to, 0);
    const [a, b, d] = [from.lat * RAD, to.lat * RAD, (to.lon - from.lon) * RAD];
    return { az, km: EARTH_KM * Math.acos(Math.max(-1, Math.min(1, Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d)))) };
}

function world(name: "Sun" | "Moon" | "Mars" | "Jupiter", at: Date, from: Spot): Look {
    const here = new A.Observer(from.lat, from.lon, 0);
    const e = A.Equator(A.Body[name], at, here, true, true);
    const h = A.Horizon(at, here, e.ra, e.dec, "normal");
    return { az: h.azimuth, el: h.altitude, km: e.dist * A.KM_PER_AU };
}
/** Voyager 1, so far off that only the Earth's turning moves it: its place among the stars, and 3.6 AU further each year. */
function voyager(at: Date, from: Spot): Look {
    const h = A.Horizon(at, new A.Observer(from.lat, from.lon, 0), 17.27, 12.4, "normal");
    const years = (at.getTime() - Date.UTC(2026, 0, 1)) / (365.25 * 86_400_000);
    return { az: h.azimuth, el: h.altitude, km: (169.6 + 3.57 * years) * A.KM_PER_AU };
}

/** `iss`: where the station is now, if that's known; `from`: whose sky. */
export const targets = (iss: () => { lat: number; lon: number; alt: number } | null, from = KOLKATA): Target[] => [
    {
        id: "iss",
        name: "the ISS",
        look() {
            const s = iss();
            return s && lookFrom(from, s, s.alt);
        },
    },
    // (these two keep pace with the Earth, so they're always there: their longitudes from their orbits, 30 December 2026)
    { id: "insat", name: "INSAT-3DS", look: () => lookFrom(from, { lat: 0, lon: 82.1 }, 35_786) },
    { id: "moon", name: "the Moon", look: (at) => world("Moon", at, from) },
    // (it keeps to the Sun's side of us, 1.5 million km out)
    { id: "aditya", name: "Aditya-L1", look: (at) => ({ ...world("Sun", at, from), km: 1_500_000 }) },
    // (and this one to the far side, as far out: right opposite the Sun)
    {
        id: "webb",
        name: "the Webb telescope",
        look(at) {
            const sun = world("Sun", at, from);
            return { az: (sun.az + 180) % 360, el: -sun.el, km: 1_500_000 };
        },
    },
    { id: "jupiter", name: "Jupiter", look: (at) => world("Jupiter", at, from) },
    { id: "mars", name: "Mars", look: (at) => world("Mars", at, from) },
    { id: "voyager", name: "Voyager 1", look: (at) => voyager(at, from) },
    { id: "gsat", name: "GSAT-29", look: () => lookFrom(from, { lat: 0, lon: 55.2 }, 35_786) },
];
/** The dish doesn't look lower than this. */
export const LOWEST = 8;

const WINDS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const wind = (az: number) => WINDS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
export function farOff(km: number) {
    if (km >= 1e9) return `${(km / 1e9).toFixed(1)} billion km`;
    if (km >= 1e6) return `${km >= 1e7 ? Math.round(km / 1e6) : (km / 1e6).toFixed(1)} million km`;
    return `${(km >= 10_000 ? Math.round(km / 100) * 100 : Math.round(km)).toLocaleString("en-US")} km`;
}
