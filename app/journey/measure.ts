import { best, legOf, placesIn, type Leg, type Spot } from "@/lib/trip";

// The measuring, done in the visitor's own browser: what it noted as the page came, and a
// few short errands to each place and back, against the clock.

export type Trip = {
    you: Spot;
    /** to the nearest machine that had the page ready */
    near: Leg | null;
    /** and to where what isn't kept is made */
    far: Leg | null;
    /** as this page came: finding the address, opening the line, and how much there was */
    page: { looked: number; opened: number; bytes: number };
};
const GOES = { near: 7, far: 4 };
const PATIENCE_MS = 12_000;

async function errand(url: string) {
    const t = performance.now();
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(PATIENCE_MS) });
    const ms = performance.now() - t;
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return { ms, label: r.headers.get("x-vercel-id"), r };
}
/** Several goes, one after another; the first isn't counted, since it may have to open the line. */
async function timed(url: string, goes: number) {
    const first = await errand(url);
    const all: number[] = [];
    for (let i = 0; i < goes; i++) all.push((await errand(url)).ms);
    return { first, ms: best(all) ?? first.ms };
}

function asItCame(): Trip["page"] {
    const [n] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (!n) return { looked: 0, opened: 0, bytes: 0 };
    return { looked: n.domainLookupEnd - n.domainLookupStart, opened: n.connectEnd - n.connectStart, bytes: n.transferSize || n.encodedBodySize };
}

export async function measure(): Promise<Trip> {
    const near = await timed("/api/ping", GOES.near);
    const far = await timed("/api/journey", GOES.far);
    const place: { lat: number; lon: number; city: string | null } | null = await far.first.r.json();
    const by = placesIn(far.first.label);
    const edge = placesIn(near.first.label).near ?? by.near;
    // (nobody can say where they are: then as near as the machine that answered)
    const you = place ? { name: place.city ?? "you", lat: place.lat, lon: place.lon } : edge;
    if (!you) throw new Error("Nowhere to start from");
    const elsewhere = by.far && by.far !== edge ? by.far : null;
    return { you, near: edge && edge !== you ? legOf(you, edge, near.ms) : null, far: elsewhere && legOf(you, elsewhere, far.ms), page: asItCame() };
}
