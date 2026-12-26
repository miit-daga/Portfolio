import { haversineKm } from "@/lib/locate";

// How far a page came, and how long that took (app/journey), against how long light would
// need. The measuring is done in the visitor's browser; this makes sense of it.

export type Spot = { name: string; lat: number; lon: number };

/** Where the site's host has its machines, by the names it gives them. */
export const REGIONS: Record<string, Spot> = {
    arn1: { name: "Stockholm", lat: 59.33, lon: 18.07 },
    bom1: { name: "Mumbai", lat: 19.08, lon: 72.88 },
    cdg1: { name: "Paris", lat: 48.86, lon: 2.35 },
    cle1: { name: "Cleveland", lat: 41.5, lon: -81.69 },
    cpt1: { name: "Cape Town", lat: -33.92, lon: 18.42 },
    dub1: { name: "Dublin", lat: 53.35, lon: -6.26 },
    dxb1: { name: "Dubai", lat: 25.2, lon: 55.27 },
    fra1: { name: "Frankfurt", lat: 50.11, lon: 8.68 },
    gru1: { name: "São Paulo", lat: -23.55, lon: -46.63 },
    hkg1: { name: "Hong Kong", lat: 22.32, lon: 114.17 },
    hnd1: { name: "Tokyo", lat: 35.68, lon: 139.65 },
    iad1: { name: "Washington", lat: 38.9, lon: -77.04 },
    icn1: { name: "Seoul", lat: 37.57, lon: 126.98 },
    kix1: { name: "Osaka", lat: 34.69, lon: 135.5 },
    lhr1: { name: "London", lat: 51.51, lon: -0.13 },
    pdx1: { name: "Portland", lat: 45.52, lon: -122.68 },
    sfo1: { name: "San Francisco", lat: 37.77, lon: -122.42 },
    sin1: { name: "Singapore", lat: 1.35, lon: 103.82 },
    syd1: { name: "Sydney", lat: -33.87, lon: 151.21 },
    yul1: { name: "Montréal", lat: 45.5, lon: -73.57 },
};

const LIGHT_KM_MS = 299.792458;
const GLASS = 1.468; // how much slower light goes in a cable
const PACKET = 1400; // bytes of a page in one packet, about

/** There and back for light, in a cable laid straight (ms). */
export const lightThereAndBack = (km: number) => (2 * km * GLASS) / LIGHT_KM_MS;
export const packetsIn = (bytes: number) => Math.max(1, Math.ceil(bytes / PACKET));

/** The two places in the host's own label for a reply: "bom1::iad1::…" came by way of the first, and was made in the second. */
export function placesIn(label: string | null): { near: Spot | null; far: Spot | null } {
    const [near, far] = (label ?? "").split("::").map((r) => (Object.hasOwn(REGIONS, r) ? REGIONS[r] : null));
    return { near: near ?? null, far: far ?? null };
}

/** The best of several goes: the others waited for something. */
export const best = (all: number[]) => (all.length ? Math.min(...all) : null);

export type Leg = { from: Spot; to: Spot; km: number; ms: number; light: number };
export function legOf(from: Spot, to: Spot, ms: number): Leg {
    const km = haversineKm(from.lat, from.lon, to.lat, to.lon);
    return { from, to, km, ms, light: lightThereAndBack(km) };
}

type V3 = [number, number, number];
/** A place on a globe of radius 1, as the site's Earth is turned. */
export function onGlobe({ lat, lon }: Pick<Spot, "lat" | "lon">, up = 0): V3 {
    const [a, b, r] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180, 1 + up];
    return [Math.cos(a) * Math.cos(b) * r, Math.sin(a) * r, -Math.cos(a) * Math.sin(b) * r];
}
/** The way from one to another over the ground, `n` steps, lifted in the middle by how far it is. */
export function wayBetween(a: Spot, b: Spot, n: number): V3[] {
    const [p, q] = [onGlobe(a), onGlobe(b)];
    const angle = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
    const lift = 0.02 + angle * 0.13;
    return Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        const [k, l] = angle < 1e-6 ? [1 - t, t] : [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
        const up = 1.002 + lift * 4 * t * (1 - t);
        return [(p[0] * k + q[0] * l) * up, (p[1] * k + q[1] * l) * up, (p[2] * k + q[2] * l) * up];
    });
}
/** Halfway between them, on the ground, and how far off to stand to see both (from the middle, in the Earth's own radius). */
export function standBack(a: Spot, b: Spot): { at: V3; far: number } {
    const [p, q] = [onGlobe(a), onGlobe(b)];
    const sum: V3 = [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
    const n = Math.hypot(...sum) || 1;
    const angle = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
    return { at: [sum[0] / n, sum[1] / n, sum[2] / n], far: 1.32 + Math.min(2.7, angle * 1.35) };
}
