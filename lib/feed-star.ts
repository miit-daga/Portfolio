import { isOwnVisit } from "@/lib/own-visits";
import type { StarNow } from "@/lib/visitors-star";
import { dayKey } from "@/lib/utils";

// A visit feeds the visitors' star (lib/visitors-star.ts), once a day from each browser.
// Miit's own don't: he can't keep it going by himself.

const KEY = "star-fed";
const today = () => dayKey();
let asked: Promise<StarNow | null> | null = null;

const ask = (method: "GET" | "POST") =>
    fetch("/api/star", { method, cache: "no-store", signal: AbortSignal.timeout(15_000) })
        .then((r) => (r.ok ? (r.json() as Promise<StarNow>) : null))
        .catch(() => null);

/** Whether this browser has fed it today. (Where that can't be remembered, the server still counts once a day.) */
export function hasFed() {
    try {
        return localStorage.getItem(KEY) === today();
    } catch {
        return false;
    }
}

/** Feeds it if today's visit hasn't yet; how it is, either way. */
export function visitStar(): Promise<StarNow | null> {
    if (isOwnVisit() || hasFed()) return ask("GET");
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
