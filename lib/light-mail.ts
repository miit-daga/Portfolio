// The slowest inbox (app/lightspeed): a message goes to its destination at the speed
// of light, in real time, and can't be read by anyone until it's there. What's here is
// worked out the same way by the server, which keeps them (app/api/light-mail), and
// by the page, which shows them on their way.

export const LIGHT_KM_S = 299_792.458;
export const AU_KM = 149_597_870.7;
const YEAR_S = 365.25 * 86_400;

export const MAX_TEXT = 140;
export const MAX_NAME = 24;

/** Where a message can go. */
export const DESTINATIONS = ["moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "voyager", "proxima"] as const;
export type Destination = (typeof DESTINATIONS)[number];
export const isDestination = (v: unknown): v is Destination => DESTINATIONS.some((d) => d === v);

/** How far each is from the Earth at the moment, in km. */
export type Places = Record<Destination, number>;
export const NAMES: Record<Destination, string> = {
    moon: "the Moon",
    mercury: "Mercury",
    venus: "Venus",
    mars: "Mars",
    jupiter: "Jupiter",
    saturn: "Saturn",
    uranus: "Uranus",
    neptune: "Neptune",
    pluto: "Pluto",
    voyager: "Voyager 1",
    proxima: "Proxima Centauri",
};
export const PROXIMA_KM = 4.2465 * YEAR_S * LIGHT_KM_S;

/** A message as anyone may see it: its words only once it has arrived. */
export type Mail = { id: string; name: string; from: string | null; to: Destination; at: number; arrives: number; text: string | null };
/** A message's name, made where it's written, so that one sent twice (its answer lost on the way) is still one. */
export const MAIL_ID = /^[a-f0-9]{8}$/;
export const newId = () => crypto.randomUUID().slice(0, 8);

export type Kept = Mail & { text: string };
const isKept = (m: Partial<Kept> | null): m is Kept =>
    !!m && isDestination(m.to) && [m.id, m.name, m.text].every((v) => typeof v === "string") && [m.at, m.arrives].every(Number.isFinite);
/** One as it was stored; null if it's damaged. */
export function readKept(json: string): Kept | null {
    try {
        const m: Partial<Kept> | null = JSON.parse(json);
        return isKept(m) ? m : null;
    } catch {
        return null;
    }
}

export type Inbox = { now: number; places: Places; travelling: Mail[]; arrived: Mail[]; sent: number };

export const travelMs = (km: number) => (km / LIGHT_KM_S) * 1000;
/** How far a message has got, in km. */
export const kmAt = (m: Pick<Mail, "at" | "arrives">, now: number) => (Math.max(0, Math.min(now, m.arrives) - m.at) / 1000) * LIGHT_KM_S;
export const hasArrived = (m: Pick<Mail, "arrives">, now: number) => now >= m.arrives;

// ---- the line --------------------------------------------------------------------

// Space is mostly nothing, so the line from the Earth is squeezed: each equal step along
// it is about ten times farther than the last. Voyager 1 is at 80 hundredths of it, and
// the last fifth is the gap to the nearest star, a thousand and more times as far again.
const NEAR = 40_000;
const VOYAGER_AT = 0.8;
export const squeeze = (km: number) => Math.log10(1 + km / NEAR);

/** Where along the line (0 the Earth, 1 the star) something this far away is. */
export function along(km: number, voyager: number) {
    if (km <= voyager) return (VOYAGER_AT * squeeze(km)) / squeeze(voyager);
    const past = (squeeze(km) - squeeze(voyager)) / (squeeze(PROXIMA_KM) - squeeze(voyager));
    return Math.min(1, VOYAGER_AT + (1 - VOYAGER_AT) * past);
}

// Toward the Sun from here, not away from it
const SUNWARD = new Set<Destination>(["mercury", "venus"]);

/** What it has just passed, and what's next on its way (null past the last). */
export function between(km: number, places: Places, to: Destination) {
    const stops = (Object.entries(places) as [Destination, number][])
        .filter(([id, d]) => id === to || (d < places[to] && SUNWARD.has(id) === SUNWARD.has(to))).sort((a, b) => a[1] - b[1]);
    const next = stops.find(([, d]) => d > km) ?? null;
    const passed = stops.filter(([, d]) => d <= km).at(-1) ?? null;
    return { passed: passed?.[0] ?? null, next: next ? { id: next[0], ms: travelMs(next[1] - km) } : null };
}

// ---- in words --------------------------------------------------------------------

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
/** A length of time, in its two largest units: "4 hours 12 minutes". */
export function lasting(ms: number) {
    const s = Math.max(0, ms / 1000);
    if (s < 10) return `${s.toFixed(1)} seconds`;
    const units: [string, number][] = [["year", YEAR_S], ["day", 86_400], ["hour", 3600], ["minute", 60], ["second", 1]];
    const i = units.findIndex(([, n]) => s >= n);
    const [unit, size] = units[i];
    const whole = Math.floor(s / size);
    const less = units[i + 1];
    const rest = less ? Math.floor((s - whole * size) / less[1]) : 0;
    return rest ? `${plural(whole, unit)} ${plural(rest, less[0])}` : plural(whole, unit);
}

/** The same, short: "8 min", "1 h 17 min", "4.2 years". */
export function briefly(ms: number) {
    const s = ms / 1000;
    if (s < 60) return `${s.toFixed(1)} s`;
    const min = Math.round(s / 60);
    if (min < 60) return `${min} min`;
    if (s < 86_400) return `${Math.floor(min / 60)} h ${min % 60} min`;
    if (s < YEAR_S) return plural(Math.round(s / 86_400), "day");
    return `${(s / YEAR_S).toFixed(1)} years`;
}
