// Where a visitor is, about: from the headers Vercel adds after placing them, or, for trying
// it locally, where there are none, from ?lat=&lon=&city=. Server-side; nothing is kept.

const num = (s: string | null) => {
    const n = parseFloat(s ?? "");
    return Number.isFinite(n) ? n : null;
};
/** A header or query value, percent-decoded (Vercel encodes city names) and cut short. */
export function decoded(s: string | null) {
    if (!s) return null;
    try {
        return decodeURIComponent(s).slice(0, 60);
    } catch {
        return s.slice(0, 60);
    }
}

/** Null when nobody can say. */
export function placeOf(req: Request): { lat: number; lon: number; city: string | null } | null {
    const q = new URL(req.url).searchParams;
    const lat = num(req.headers.get("x-vercel-ip-latitude")) ?? num(q.get("lat"));
    const lon = num(req.headers.get("x-vercel-ip-longitude")) ?? num(q.get("lon"));
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon, city: decoded(req.headers.get("x-vercel-ip-city")) ?? decoded(q.get("city")) };
}
