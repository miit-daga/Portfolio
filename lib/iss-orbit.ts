import { hasKv, kv } from "@/lib/store";

// The Space Station's orbit (a TLE, from CelesTrak), for when it can be seen
// (app/api/iss-pass). Fetched at most every 12 hours and kept in Redis, so CelesTrak is
// asked rarely.

type Tle = [string, string];
const TLE_URL = "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE";
const TLE_KEY = "iss:tle";
const TLE_MAX_AGE = 12 * 3600_000;
let tleCache: { at: number; tle: Tle } | null = null;
// (after a failure CelesTrak is left alone for a minute)
let failedAt = 0;

const fresh = (k: typeof tleCache) => k !== null && Date.now() - k.at < TLE_MAX_AGE;
/** The one Redis has; null if it has none, or can't be asked. */
async function kept(): Promise<typeof tleCache> {
    if (!hasKv()) return null;
    try {
        return JSON.parse((await kv<string | null>(["GET", TLE_KEY])) ?? "null");
    } catch {
        return null;
    }
}

export async function orbit(): Promise<Tle | null> {
    if (!fresh(tleCache)) {
        // (even an old one: it's what there is if CelesTrak doesn't answer)
        const k = await kept();
        if (k && (!tleCache || k.at > tleCache.at)) tleCache = k;
    }
    if (tleCache && fresh(tleCache)) return tleCache.tle;
    if (Date.now() - failedAt < 60_000) return tleCache?.tle ?? null;
    try {
        const r = await fetch(TLE_URL, { cache: "no-store", signal: AbortSignal.timeout(6000) });
        const lines = (await r.text())
            .split("\n")
            .map((l) => l.trim())
            .filter((l) => /^[12] 25544/.test(l));
        if (!r.ok || lines.length < 2) throw new Error("no TLE");
        tleCache = { at: Date.now(), tle: [lines[0], lines[1]] };
        if (hasKv()) void kv(["SET", TLE_KEY, JSON.stringify(tleCache), "EX", 7 * 86400]).catch(() => {});
        return tleCache.tle;
    } catch {
        // CelesTrak slow or down: an older orbit is still good for days
        failedAt = Date.now();
        return tleCache?.tle ?? null;
    }
}
