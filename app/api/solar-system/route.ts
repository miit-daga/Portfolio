import { NextResponse, after } from "next/server";
import * as A from "astronomy-engine";
import { Partly, kept } from "@/lib/kept";
import { hasKv, kv } from "@/lib/store";

// Where the planets are today, for the solar system in the site's background
// (lib/solar-system.ts): each one's heliocentric ecliptic longitude (its true
// angle round the Sun), its distance from the Earth, and the Moon's
// geocentric longitude (for its place round the Earth, and so its phase).
// Worked out here so the page doesn't carry the ephemeris; an hour's cache.
//
// And three spacecraft on their own paths: Parker Solar Probe, and Voyager 1
// and 2, from NASA JPL's Horizons service (heliocentric, ecliptic): each one's
// track for today and tomorrow, every 6 hours, fetched once a day and kept in
// Redis, so the page can place it at the very moment, between the points
// (lib/solar-system.ts). The day's first visitor doesn't wait for that: each
// track covers two days, so yesterday's serves while today's is fetched after
// answering. If Horizons is down they're left out.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BODIES = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"] as const;
const CRAFT = [
    { id: "-96", name: "Parker Solar Probe" },
    { id: "-31", name: "Voyager 1" },
    { id: "-32", name: "Voyager 2" },
] as const;

/** its place now (as fetched), and its track: [time (ms), x, y, z (AU, heliocentric ecliptic)] every 6 hours */
export type Craft = { name: (typeof CRAFT)[number]["name"]; lon: number; au: number; track?: [number, number, number, number][] };
export type SolarNow = {
    at: number;
    planets: { name: (typeof BODIES)[number]; lon: number; fromEarthAu: number | null }[];
    moonLon: number;
    craft: Craft[];
};

let refreshing = false;

const craftKey = (day: string) => `solar:craft:v2:${day}`;
const degrees = (x: number, y: number) => ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

/** One spacecraft's track from Horizons, today to tomorrow's end every 6 hours, and its place at the start. */
async function horizons(id: string, day: string, next: string): Promise<{ lon: number; au: number; track: [number, number, number, number][] } | null> {
    const q = new URLSearchParams({
        format: "json",
        COMMAND: `'${id}'`,
        EPHEM_TYPE: "'VECTORS'",
        CENTER: "'500@10'",
        START_TIME: `'${day}'`,
        STOP_TIME: `'${next}'`,
        STEP_SIZE: "'6h'",
        VEC_TABLE: "'1'",
        REF_PLANE: "'ECLIPTIC'",
        OUT_UNITS: "'AU-D'",
        MAKE_EPHEM: "'YES'",
        OBJ_DATA: "'NO'",
    });
    try {
        const r = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
        const text = ((await r.json()) as { result?: string }).result ?? "";
        const block = /\$\$SOE([\s\S]*?)\$\$EOE/.exec(text)?.[1];
        if (!block) return null;
        // each point: its Julian date, then X, Y and Z
        const jds = [...block.matchAll(/^\s*(\d{7}\.\d+) = A\.D\./gm)].map((m) => Number(m[1]));
        const xyz = [...block.matchAll(/[XYZ] =\s*([-+0-9.E]+)/g)].map((m) => Number(m[1]));
        const track: [number, number, number, number][] = jds.map((jd, i) => [Math.round((jd - 2440587.5) * 86_400_000), xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]]);
        if (!track.length || !track.every((p) => p.every(Number.isFinite))) return null;
        const [, x, y, z] = track[0];
        return { lon: degrees(x, y), au: Math.hypot(x, y, z), track };
    } catch {
        return null;
    }
}

/** Today's tracks from Horizons, kept for the day. `spare`: yesterday's are serving meanwhile. */
async function fetchCraft(day: string, spare = false): Promise<Craft[]> {
    const next = new Date(Date.parse(day) + 2 * 86_400_000).toISOString().slice(0, 10);
    // (one after another: Horizons turns away several at once)
    const out: Craft[] = [];
    for (const c of CRAFT) {
        const place = await horizons(c.id, day, next);
        if (place) out.push({ name: c.name, ...place });
    }
    const all = out.length === CRAFT.length;
    // all three kept for the day; with one missing, only an hour, to try again
    // (or not at all, while yesterday's still has all three)
    if (out.length && hasKv() && (all || !spare)) await kv(["SET", craftKey(day), JSON.stringify(out), "EX", all ? 2 * 86400 : 3600]).catch(() => {});
    return out;
}

/** Yesterday's tracks, from today's start on; null unless all three reach through today. */
function fromYesterday(raw: string | null, day: string): Craft[] | null {
    if (!raw) return null;
    const start = Date.parse(day);
    const out: Craft[] = [];
    for (const c of JSON.parse(raw) as Craft[]) {
        const track = (c.track ?? []).filter((p) => p[0] >= start);
        if (track.length < 2 || track[track.length - 1][0] < start + 86_400_000) return null;
        const [, x, y, z] = track[0];
        out.push({ name: c.name, lon: degrees(x, y), au: Math.hypot(x, y, z), track });
    }
    return out.length === CRAFT.length ? out : null;
}

async function craftToday(): Promise<Craft[]> {
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    if (hasKv()) {
        try {
            const yesterday = new Date(now - 86_400_000).toISOString().slice(0, 10);
            const [kept, before] = await kv<(string | null)[]>(["MGET", craftKey(day), craftKey(yesterday)]);
            if (kept) return JSON.parse(kept) as Craft[];
            const spare = fromYesterday(before, day);
            if (spare) {
                if (!refreshing) {
                    refreshing = true;
                    after(() => fetchCraft(day, true).finally(() => (refreshing = false)));
                }
                return spare;
            }
        } catch {
            /* fetch instead */
        }
    }
    return fetchCraft(day);
}

async function work(): Promise<SolarNow> {
    const now = new Date();
    const v: SolarNow = {
        at: now.getTime(),
        planets: BODIES.map((name) => ({
            name,
            lon: A.EclipticLongitude(A.Body[name], now),
            fromEarthAu: name === "Earth" ? null : A.GeoVector(A.Body[name], now, true).Length(),
        })),
        moonLon: A.EclipticGeoMoon(now).lon,
        craft: await craftToday(),
    };
    if (v.craft.length < CRAFT.length) throw new Partly(v);
    return v;
}

// (kept an hour; six hours old it's worked out while the visitor waits. With
// Horizons down, it isn't asked again for a minute)
const solar = kept("solar-system", work, { every: 3600, atMost: 6 * 3600, rest: 60 });

export async function GET() {
    let v: SolarNow;
    try {
        v = await solar("");
    } catch (error) {
        if (!(error instanceof Partly)) throw error;
        v = error.value as SolarNow;
    }
    return NextResponse.json(v, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
