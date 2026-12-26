import { plainText } from "@/lib/words";

/** The city Vercel places a visitor in, as it can be shown; null where it doesn't know. Server-side only. */
export function cityOf(req: Request) {
    const raw = req.headers.get("x-vercel-ip-city");
    if (!raw) return null;
    try {
        return plainText(decodeURIComponent(raw), 40) || null;
    } catch {
        return null;
    }
}
