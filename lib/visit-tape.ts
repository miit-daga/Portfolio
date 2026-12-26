import { PLACES, type Step, type Visit } from "@/lib/visit-record";
import { SECTIONS } from "@/constants/sections";

// What a visit's record is pressed from (app/record): every two seconds, which part of the
// site is in view, and how much the visitor is moving about in it. Kept in this browser
// only, and started again after half an hour away.

const KEY = "visit-tape";
const EVERY_MS = 2000;
const AWAY_MS = 30 * 60_000;
const MOST = 1800; // an hour
type Kept = { at: number; last: number; s: string };

const placeNumber = (id: string) => Math.max(0, PLACES.findIndex((p) => p.id === id));
function whereNow() {
    const path = window.location.pathname;
    if (path !== "/") return placeNumber(PLACES.find((p) => p.id.startsWith("/") && path.startsWith(p.id))?.id ?? "else");
    let now = "hero";
    for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.5) now = s.id;
    }
    return placeNumber(now);
}

const whole = (k: Partial<Kept> | null): k is Kept => typeof k?.s === "string" && [k.at, k.last].every(Number.isFinite);
function read(): Kept | null {
    try {
        const k = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<Kept> | null;
        return whole(k) && Date.now() - k.last < AWAY_MS ? k : null;
    } catch {
        return null;
    }
}

/** Records while the page is open; returns its stop. */
export function recordVisit() {
    let moved = 0;
    const more = (n: number) => () => void (moved += n);
    const [scroll, move, press] = [more(3), more(0.35), more(16)];
    const heard: [string, () => void][] = [["scroll", scroll], ["pointermove", move], ["pointerdown", press], ["keydown", press]];
    heard.forEach(([e, f]) => window.addEventListener(e, f, { passive: true, capture: true }));
    const id = window.setInterval(() => {
        if (document.hidden) return;
        const energy = moved < 2 ? 0 : moved < 40 ? 1 : moved < 130 ? 2 : 3;
        moved = 0;
        const k = read() ?? { at: Date.now(), last: 0, s: "" };
        // (one character each: the place and the energy, as in the link)
        const s = (k.s + String.fromCharCode(48 + whereNow() * 4 + energy)).slice(-MOST);
        try {
            localStorage.setItem(KEY, JSON.stringify({ at: k.at, last: Date.now(), s }));
        } catch {
            /* no record of this one */
        }
    }, EVERY_MS);
    return () => {
        window.clearInterval(id);
        heard.forEach(([e, f]) => window.removeEventListener(e, f, { capture: true }));
    };
}

const STARS = ["ANDROMEDA", "VEGA", "RIGEL", "LYRA", "ORION", "DRACO", "CYGNUS", "ALTAIR"];
/** The callsign the footer gave them, or one like it. */
function callsign(at: number) {
    try {
        const c = sessionStorage.getItem("visitor-callsign");
        if (c && /^[A-Z][A-Z-]{1,15}-\d{1,3}$/.test(c)) return c;
    } catch {
        /* one like it */
    }
    return `${STARS[Math.floor(at / 1000) % STARS.length]}-${10 + (Math.floor(at / 7000) % 90)}`;
}

/** This visit so far: its samples and the rest, for pressing. Null with too little to go on. */
export function visitSoFar(steps: (s: Step[]) => Step[]): Visit | null {
    const k = read();
    if (!k || k.s.length < 8) return null;
    const samples = [...k.s].map((c) => ({ place: (c.charCodeAt(0) - 48) >> 2, energy: (c.charCodeAt(0) - 48) & 3 })).filter((s) => s.place >= 0 && s.place < PLACES.length);
    return { steps: steps(samples), at: Math.floor(k.at / 60_000), long: Math.max(1, Math.round((k.s.length * EVERY_MS) / 60_000)), name: callsign(k.at) };
}
