import { isOwnVisit } from "@/lib/own-visits";
import type { StarNow } from "@/lib/visitors-star";

// A visit feeds the visitors' star (lib/visitors-star.ts), once a day from each browser.
// Miit's own don't: he can't keep it going by himself.

const KEY = "star-fed";
const today = () => new Date().toISOString().slice(0, 10);
let asked: Promise<StarNow | null> | null = null;

const ask = (method: "GET" | "POST") =>
    fetch("/api/star", { method, cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<StarNow>) : null))
        .catch(() => null);

/** Feeds it if today's visit hasn't yet; how it is, either way. */
export function visitStar(): Promise<StarNow | null> {
    if (isOwnVisit()) return ask("GET");
    try {
        if (localStorage.getItem(KEY) === today()) return ask("GET");
    } catch {
        /* the server counts them too */
    }
    asked ??= ask("POST").then((d) => {
        try {
            if (d) localStorage.setItem(KEY, today());
        } catch {
            /* ignore */
        }
        return d;
    });
    return asked;
}
