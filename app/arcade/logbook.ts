// The pilot's logbook: the badges, the rank they add up to, the days flown in
// a row, and the ship's colours they unlock. All of it is kept in this browser
// and nothing is sent anywhere. Scores already earned count: badges the
// other games' own records prove are given the first time it's opened. The
// terminal's `logbook` command (public/terminal.html) lists the same badges and
// ranks: a new one here goes there too.

/** A number remembered on this device (0 if there's none, or it can't be read). */
export function readNumber(key: string) {
    try {
        return Number(localStorage.getItem(key)) || 0;
    } catch {
        return 0;
    }
}
/** Remember a value on this device, where that's allowed. */
export function writeValue(key: string, value: string | number) {
    try {
        localStorage.setItem(key, String(value));
    } catch {
        /* ignore */
    }
}

export type GameId = "assist" | "run" | "flight" | "stack";
export type Badge = { id: string; game: GameId | "all"; name: string; how: string };

export const BADGES: Badge[] = [
    // Gravity Assist
    { id: "arrival", game: "assist", name: "Arrival", how: "Complete a mission" },
    { id: "full-marks", game: "assist", name: "Full marks", how: "Three stars on ten missions" },
    { id: "solar", game: "assist", name: "Planetary scientist", how: "Complete every solar system mission" },
    { id: "deep", game: "assist", name: "Into the dark", how: "Complete a deep space mission" },
    { id: "designer", game: "assist", name: "Mission designer", how: "Build a mission and fly it" },
    // Asteroid Run
    { id: "earth", game: "run", name: "Once round", how: "Go all the way round Earth" },
    { id: "mars-clean", game: "run", name: "Not a scratch", how: "Go round Mars before anything hits you" },
    { id: "giants", game: "run", name: "Grand tour", how: "Go round Neptune" },
    { id: "beyond", game: "run", name: "Past the horizon", how: "Go round the black hole" },
    { id: "needle", game: "run", name: "Threading the needle", how: "Five close calls in a row" },
    { id: "ace", game: "run", name: "Ace", how: "Twelve close calls in a row" },
    { id: "surfer", game: "run", name: "Comet surfer", how: "Ride a comet's tail for four seconds" },
    // Free flight
    { id: "rings", game: "flight", name: "Ring master", how: "Fly through ten rings in one flight" },
    { id: "medal", game: "flight", name: "On the podium", how: "Win a medal in a ring race" },
    { id: "gold", game: "flight", name: "Course record", how: "Win gold on every race course" },
    { id: "voyager", game: "flight", name: "Old friend", how: "Find the lost Voyager" },
    { id: "derelict", game: "flight", name: "Anyone home?", how: "Find the derelict station" },
    { id: "cave", game: "flight", name: "Deep freeze", how: "Fly inside the ice cave" },
    // Stack the Station
    { id: "ten", game: "stack", name: "Room to live", how: "Stack ten modules" },
    { id: "steady", game: "stack", name: "Steady hands", how: "Five Perfects in a row" },
    { id: "supplied", game: "stack", name: "Special delivery", how: "Dock a supply ship" },
    { id: "geo", game: "stack", name: "Geostationary", how: "Stack 24 modules" },
    { id: "moon", game: "stack", name: "To the Moon", how: "Stack 50 modules" },
    // all of them
    { id: "ghost", game: "all", name: "Beat yourself", how: "Beat your own ghost" },
    { id: "rounder", game: "all", name: "All-rounder", how: "Play all four games" },
    { id: "three", game: "all", name: "Regular", how: "Play three days in a row" },
    { id: "week", game: "all", name: "A week in space", how: "Play seven days in a row" },
];
const KNOWN = new Set(BADGES.map((b) => b.id));

export const RANKS: { at: number; name: string }[] = [
    { at: 0, name: "Cadet" },
    { at: 2, name: "Pilot" },
    { at: 6, name: "First officer" },
    { at: 11, name: "Captain" },
    { at: 17, name: "Commander" },
    { at: 23, name: "Admiral" },
];
/** The rank for this many badges, and the next one up. */
export function rankFor(n: number) {
    let i = 0;
    while (i + 1 < RANKS.length && n >= RANKS[i + 1].at) i++;
    return { rank: RANKS[i], next: RANKS[i + 1] ?? null };
}

// The ship's colours: its fins and wing tips, and the trail and engine behind it
export type Paint = { id: string; name: string; hull: number; accent: number; trail: number; at: number };
export const PAINTS: Paint[] = [
    { id: "standard", name: "Standard", hull: 0xe6eaef, accent: 0x14b8a6, trail: 0x7cc8ff, at: 0 },
    { id: "saffron", name: "Saffron", hull: 0xf3efe6, accent: 0xff9933, trail: 0xffb35c, at: 2 },
    { id: "rose", name: "Nebula", hull: 0xe9e4f2, accent: 0xec4899, trail: 0xf9a8d4, at: 5 },
    { id: "midnight", name: "Midnight", hull: 0x2b3448, accent: 0x60a5fa, trail: 0x818cf8, at: 9 },
    { id: "aurora", name: "Aurora", hull: 0xdfeee8, accent: 0x22c55e, trail: 0x6ee7b7, at: 13 },
    { id: "ember", name: "Re-entry", hull: 0x3a3230, accent: 0xef4444, trail: 0xff7a45, at: 18 },
    { id: "gold", name: "Voyager gold", hull: 0xe0b04c, accent: 0xfff3cd, trail: 0xffd76a, at: 23 },
];

type Book = { badges: Record<string, string>; days: { last: string; run: number; best: number }; played: GameId[]; paint: string };
const KEY = "arcade-logbook";
const EMPTY: Book = { badges: {}, days: { last: "", run: 0, best: 0 }, played: [], paint: "standard" };

const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayHere = () => dayOf(new Date());
const yesterdayHere = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return dayOf(d);
};

export function readBook(): Book {
    try {
        const b = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<Book> | null;
        if (!b || typeof b !== "object") return structuredClone(EMPTY);
        return {
            badges: Object.fromEntries(Object.entries(b.badges ?? {}).filter(([id, at]) => KNOWN.has(id) && typeof at === "string")),
            days: { last: String(b.days?.last ?? ""), run: Number(b.days?.run) || 0, best: Number(b.days?.best) || 0 },
            played: Array.isArray(b.played) ? b.played : [],
            paint: typeof b.paint === "string" ? b.paint : "standard",
        };
    } catch {
        return structuredClone(EMPTY);
    }
}
function write(b: Book) {
    try {
        localStorage.setItem(KEY, JSON.stringify(b));
    } catch {
        /* ignore */
    }
}

// Told of each new badge (the toast, logbook-panel.tsx)
const listeners = new Set<(b: Badge) => void>();
export function onBadge(f: (b: Badge) => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
}

/** Gives these badges, if they're new. */
export function award(...ids: string[]) {
    const book = readBook();
    const fresh = ids.filter((id) => KNOWN.has(id) && !book.badges[id]);
    if (!fresh.length) return;
    fresh.forEach((id) => (book.badges[id] = todayHere()));
    write(book);
    fresh.forEach((id) => listeners.forEach((f) => f(BADGES.find((b) => b.id === id)!)));
}

/** A game played through: the day counts, and the game does. */
export function logPlay(game: GameId) {
    const book = readBook();
    const today = todayHere();
    if (book.days.last !== today) {
        book.days.run = book.days.last === yesterdayHere() ? book.days.run + 1 : 1;
        book.days.best = Math.max(book.days.best, book.days.run);
        book.days.last = today;
    }
    if (!book.played.includes(game)) book.played.push(game);
    write(book);
    if (book.played.length >= 4) award("rounder");
    if (book.days.run >= 3) award("three");
    if (book.days.run >= 7) award("week");
}

/** Days in a row, as it stands now (a missed day ends it). */
export function streakNow(book: Book) {
    return book.days.last === todayHere() || book.days.last === yesterdayHere() ? book.days.run : 0;
}
export const flownToday = (book: Book) => book.days.last === todayHere();

/** The badges Gravity Assist's stars prove (`solar` of its missions come first, then deep space). */
export function awardStars(stars: number[], solar: number) {
    const out: string[] = [];
    if (stars.some((s) => s > 0)) out.push("arrival");
    if (stars.filter((s) => s >= 3).length >= 10) out.push("full-marks");
    if (stars.length >= solar && stars.slice(0, solar).every((s) => s > 0)) out.push("solar");
    if (stars.slice(solar).some((s) => s > 0)) out.push("deep");
    award(...out);
}

/** What was earned before there was a logbook, from the games' own records. */
export function awardPast() {
    try {
        const stars = JSON.parse(localStorage.getItem("arcade-assist") || "[]");
        if (Array.isArray(stars)) awardStars(stars.map((s) => Number(s) || 0), 15);
        const tall = Number(localStorage.getItem("arcade-stack-best")) || 0;
        const out: string[] = [];
        if (tall >= 10) out.push("ten");
        if (tall >= 24) out.push("geo");
        if (tall >= 50) out.push("moon");
        award(...out);
    } catch {
        /* ignore */
    }
}

export const paintOpen = (p: Paint, badges: number) => badges >= p.at;
export function choosePaint(id: string) {
    const book = readBook();
    const p = PAINTS.find((x) => x.id === id);
    if (!p || !paintOpen(p, Object.keys(book.badges).length)) return;
    book.paint = id;
    write(book);
}
/** The colours the ship flies in now. */
export function paintNow(): Paint {
    const book = readBook();
    const p = PAINTS.find((x) => x.id === book.paint);
    return p && paintOpen(p, Object.keys(book.badges).length) ? p : PAINTS[0];
}
