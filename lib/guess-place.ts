// Where a visitor is, about: the town their connection comes from, as the host works it
// out (app/api/journey), or Kolkata when nobody can say.

export type Guess = { lat: number; lon: number; name: string; /** whether it's theirs */ theirs: boolean };
export const KOLKATA: Guess = { lat: 22.5726, lon: 88.3639, name: "Kolkata", theirs: false };

export async function guessPlace(): Promise<Guess> {
    const r = await fetch("/api/journey", { signal: AbortSignal.timeout(12_000) }).catch(() => null);
    const p = r?.ok ? ((await r.json().catch(() => null)) as { lat: number; lon: number; city: string | null } | null) : null;
    return p ? { lat: p.lat, lon: p.lon, name: p.city ?? "your town", theirs: true } : KOLKATA;
}

/** Where the host places the visitor (app/api/visitor-location); null where it can't say. */
export async function visitorPlace(): Promise<{ lat: number; lon: number; city: string | null } | null> {
    const d = await fetch("/api/visitor-location").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    return d && Number.isFinite(d.lat) && Number.isFinite(d.lon) ? { lat: d.lat, lon: d.lon, city: d.city || null } : null;
}
