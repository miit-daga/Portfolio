// A small website's machinery, working (app/break): a load balancer, three servers, a cache
// and a database, with every request followed from one to the next. Times are in seconds.
//
// Two things make it break the way real ones do. A server has only so many workers, and
// each is kept for as long as its request takes; so when the database stops answering, the
// workers all end up waiting for it, and even what the cache could have answered can't be.
// And the load balancer finds out that a server has gone only when it next asks.

export const SERVERS = ["s1", "s2", "s3"] as const;
export type ServerId = (typeof SERVERS)[number];
export type Part = ServerId | "cache" | "db";
export const PARTS: Part[] = [...SERVERS, "cache", "db"];
export type Spot = Part | "lb" | "in" | "out";

const WORKERS = 36; // (each is kept while its request is drawn going to and fro, too)
export const QUEUE = 40; // waiting at one server: past this it turns them away
const CONNECTIONS = 9;
const APP_S = 0.06;
const DB_S = 0.085;
const SLOW = 14; // times as long, when it's having a bad day
const HITS = 0.75; // what the cache can answer
const PATIENCE_S = { plain: 8, breaker: 1 }; // how long the database is waited for: with a breaker, not long
const CHECK_S = 1; // how often the load balancer asks after the servers
const MISSES = 2; // and how many times one doesn't answer before it's left out
const HOP_S = 0.34; // drawn that slowly so that it can be seen; it isn't counted
const WINDOW_S = 4;
const SURE_S = 4; // how long it's one way before it's said to be another
const TRIP = { of: 12, bad: 0.5, for: 3 }; // the breaker: so many calls, that share of them failed, and it's off that long

/** `held`: which server's worker it has. `until`: when what's being done for it is done. */
export type Request = { id: number; from: Spot; to: Spot; went: number; phase: "going" | "waiting" | "working"; at: number; until: number; held: ServerId | null; tries: number; /** sent on by a server that was up, its queue full */ full?: boolean; born: number; moved: number; end?: End; /** where it has been, if it's one that's followed */ trail?: Spot[]; took?: number };
export type End = "ok" | "old" | "failed";
export type News =
    | { kind: "off" | "on"; part: Part }
    | { kind: "noticed" | "welcomed"; part: ServerId }
    | { kind: "slowed" | "quick" | "tripped" | "mended" | Mood };
type Mood = "stuck" | "swamped" | "nobody" | "calm";
export type Safety = { retry: boolean; breaker: boolean };
type Result = { at: number; end: End; took: number };

/** Everything about it, as it is now. */
type Site = {
    random: () => number;
    up: Record<Part, boolean>;
    /** The database is up, but taking its time. */
    slow: boolean;
    /** Which servers the load balancer sends to, and how many times running each hasn't answered it. */
    trusted: Record<ServerId, boolean>;
    missed: Record<ServerId, number>;
    safety: Safety;
    requests: Request[];
    results: Result[];
    /** How the last calls to the database went. */
    calls: boolean[];
    now: number;
    nextId: number;
    turn: number;
    owed: number;
    nextCheck: number;
    /** The breaker's off till then; 0 when it's on. */
    openTill: number;
    mood: Mood;
    moodAt: number;
    totals: Record<End | "came", number>;
    news: News[];
};

const newSite = (random: () => number): Site => ({
    random,
    up: { s1: true, s2: true, s3: true, cache: true, db: true },
    slow: false,
    trusted: { s1: true, s2: true, s3: true },
    missed: { s1: 0, s2: 0, s3: 0 },
    safety: { retry: true, breaker: true },
    requests: [],
    results: [],
    calls: [],
    now: 0,
    nextId: 0,
    turn: 0,
    owed: 0,
    nextCheck: CHECK_S,
    openTill: 0,
    mood: "calm",
    moodAt: 0,
    totals: { ok: 0, old: 0, failed: 0, came: 0 },
    news: [],
});

// ---- a request on its way ------------------------------------------------------------

function send(r: Request, to: Spot) {
    Object.assign(r, { from: r.to, to, went: 0, phase: "going" });
    r.trail?.push(to);
}
const isServer = (p: Spot): p is ServerId => SERVERS.some((s) => s === p);
const busy = (w: Site, s: ServerId) => w.requests.filter((r) => r.held === s).length;
const waitingAt = (w: Site, p: Spot) => w.requests.filter((r) => r.to === p && r.phase === "waiting");
const isOpen = (w: Site) => w.safety.breaker && w.now < w.openTill;
const about = (w: Site, seconds: number) => seconds * (0.6 + 0.8 * w.random());

function finish(w: Site, r: Request, end: End) {
    const took = w.now - r.born - r.moved;
    Object.assign(r, { held: null, end, took });
    w.totals[end]++;
    w.results.push({ at: w.now, end, took });
    send(r, "out");
}

/** The next server in turn that's thought to be there. */
function pick(w: Site, not?: Spot): ServerId | null {
    const i = SERVERS.findIndex((_, k) => {
        const s = SERVERS[(w.turn + k) % SERVERS.length];
        return w.trusted[s] && s !== not;
    });
    if (i < 0) return null;
    w.turn += i + 1;
    return SERVERS[(w.turn - 1) % SERVERS.length];
}

function reachServer(w: Site, r: Request, s: ServerId) {
    if (w.up[s] && waitingAt(w, s).length < QUEUE) return void Object.assign(r, { phase: "waiting", at: w.now });
    // turned away: another, if that's allowed and it's the first time
    const other = w.safety.retry && r.tries === 0 ? pick(w, s) : null;
    if (!other) return finish(w, r, "failed");
    r.tries++;
    r.full = w.up[s];
    send(r, other);
}

function arrive(w: Site, r: Request) {
    if (r.to === "lb") {
        const s = pick(w);
        if (s) send(r, s);
        else finish(w, r, "failed");
    } else if (isServer(r.to)) reachServer(w, r, r.to);
    else if (r.to === "cache") {
        if (w.up.cache && w.random() < HITS) finish(w, r, "ok");
        else send(r, "db");
    } else if (r.to === "db") {
        // (it isn't even asked while the breaker's off: an old copy will do)
        if (isOpen(w)) finish(w, r, "old");
        else Object.assign(r, { phase: "waiting", at: w.now });
    }
}

/** Notes how a call to the database went; too many bad ones, and the breaker goes off. */
function called(w: Site, went: boolean) {
    w.calls = [...w.calls, went].slice(-TRIP.of);
    const bad = w.calls.filter((c) => !c).length;
    if (!w.safety.breaker || w.calls.length < TRIP.of || bad < TRIP.of * TRIP.bad) return;
    // (still off since the last time, it isn't news)
    if (!w.openTill) w.news.push({ kind: "tripped" });
    w.openTill = w.now + TRIP.for;
    w.calls = [];
}

// ---- the parts at work ---------------------------------------------------------------

function serve(w: Site) {
    for (const s of SERVERS) {
        if (!w.up[s]) continue;
        const free = Math.max(0, WORKERS - busy(w, s));
        for (const r of waitingAt(w, s).slice(0, free)) Object.assign(r, { phase: "working", held: s, until: w.now + about(w, APP_S) });
    }
    for (const r of w.requests) if (r.phase === "working" && isServer(r.to) && w.now >= r.until) send(r, w.up.cache ? "cache" : "db");
}

function lookUp(w: Site) {
    const there = w.requests.filter((r) => r.to === "db" && r.phase !== "going");
    const working = there.filter((r) => r.phase === "working");
    const waiting = there.filter((r) => r.phase === "waiting");
    if (w.up.db) for (const r of waiting.slice(0, Math.max(0, CONNECTIONS - working.length))) Object.assign(r, { phase: "working", until: w.now + about(w, DB_S * (w.slow ? SLOW : 1)) });
    for (const r of working.filter((q) => w.now >= q.until)) {
        called(w, true);
        finish(w, r, "ok");
    }
    const patience = w.safety.breaker ? PATIENCE_S.breaker : PATIENCE_S.plain;
    for (const r of waiting.filter((q) => q.phase === "waiting" && w.now - q.at > patience)) {
        called(w, false);
        finish(w, r, "failed");
    }
}

/** Every so often: the load balancer asks each server how it is, and the breaker is tried again. */
function check(w: Site) {
    if (w.now < w.nextCheck) return;
    w.nextCheck = w.now + CHECK_S;
    for (const s of SERVERS) {
        w.missed[s] = w.up[s] ? 0 : w.missed[s] + 1;
        const fine = w.missed[s] < MISSES;
        if (fine !== w.trusted[s]) w.news.push({ kind: fine ? "welcomed" : "noticed", part: s });
        w.trusted[s] = fine;
    }
    if (w.openTill && !isOpen(w) && w.up.db && !w.slow) {
        w.openTill = 0;
        w.news.push({ kind: "mended" });
    }
}

// ---- how it's doing ------------------------------------------------------------------

function recent(w: Site) {
    const n = w.results.length;
    const took = w.results.filter((r) => r.end !== "failed").map((r) => r.took).sort((a, b) => a - b);
    const share = (e: End) => (n ? w.results.filter((r) => r.end === e).length / n : 0);
    return { answered: 1 - share("failed"), old: share("old"), slow: took[Math.floor(took.length * 0.95)] ?? 0, perSecond: n / Math.min(WINDOW_S, Math.max(w.now, 0.5)) };
}

/** The share of the latest that were answered. (Asked at every step, so without the sorting `recent` does.) */
const answeredOf = (w: Site) => 1 - (w.results.length ? w.results.filter((r) => r.end === "failed").length / w.results.length : 0);

function moodOf(w: Site): Mood {
    const answered = answeredOf(w);
    const all = SERVERS.filter((s) => w.up[s]);
    if (!all.length) return "nobody";
    const full = all.every((s) => busy(w, s) >= WORKERS);
    if (full && (!w.up.db || w.slow)) return "stuck";
    if (full && answered < 0.97) return "swamped";
    return !full && answered > 0.985 ? "calm" : w.mood;
}
/** Says how it is, when that has changed (and not straight back again). */
function feel(w: Site) {
    const mood = moodOf(w);
    if (mood === w.mood || (mood !== "nobody" && w.now - w.moodAt < SURE_S && w.moodAt > 0)) return;
    [w.mood, w.moodAt] = [mood, w.now];
    w.news.push({ kind: mood });
}

/** Switches a part off, or on again. What a server was doing is lost with it. */
function flip(w: Site, part: Part) {
    w.up[part] = !w.up[part];
    w.news.push({ kind: w.up[part] ? "on" : "off", part });
    if (w.up[part]) return;
    if (part === "db") for (const r of w.requests) if (r.to === "db" && r.phase === "working") Object.assign(r, { phase: "waiting", at: w.now });
    if (isServer(part)) for (const r of w.requests.filter((q) => q.held === part || (q.to === part && q.phase === "waiting"))) finish(w, r, "failed");
}

/** Someone comes. */
function come(w: Site, more: Partial<Request> = {}) {
    const r: Request = { id: w.nextId++, from: "in", to: "lb", went: 0, phase: "going", at: w.now, until: 0, held: null, tries: 0, born: w.now, moved: 0, ...more };
    w.totals.came++;
    w.requests.push(r);
    return r;
}
function setSlow(w: Site, slow: boolean) {
    if (w.slow === slow) return;
    w.slow = slow;
    w.news.push({ kind: slow ? "slowed" : "quick" });
}

/** Time goes on by `dt`, with so many visitors a second. */
function step(w: Site, dt: number, visitors: number) {
    w.now += dt;
    w.owed += visitors * dt;
    for (; w.owed >= 1; w.owed--) come(w, { went: w.random() * 0.3 });
    for (const r of w.requests.filter((q) => q.phase === "going")) {
        r.went += dt / HOP_S;
        r.moved += dt;
        if (r.went >= 1) arrive(w, r);
    }
    serve(w);
    lookUp(w);
    check(w);
    w.requests = w.requests.filter((r) => !(r.to === "out" && r.went >= 1));
    w.results = w.results.filter((r) => w.now - r.at < WINDOW_S);
    feel(w);
}

export type Backend = ReturnType<typeof startBackend>;
export function startBackend(random: () => number = Math.random) {
    const w = newSite(random);
    return {
        up: w.up,
        trusted: w.trusted,
        safety: w.safety,
        totals: w.totals,
        step: (dt: number, visitors: number) => step(w, dt, visitors),
        flip: (part: Part) => flip(w, part),
        slow: () => w.slow,
        setSlow: (slow: boolean) => setSlow(w, slow),
        /** One visit that can be followed: it's kept up to date as it goes. */
        visit: (): Readonly<Request> => come(w, { trail: ["lb"] }),
        now: () => w.now,
        recent: () => recent(w),
        requests: () => w.requests,
        breakerOpen: () => isOpen(w),
        /** How full each part is, 0 to 1. */
        load: (p: Part) => {
            if (isServer(p)) return Math.min(1, busy(w, p) / WORKERS);
            return Math.min(1, w.requests.filter((r) => r.to === p && r.phase !== "going").length / CONNECTIONS);
        },
        /** How many are waiting at a part. */
        queued: (p: Part) => waitingAt(w, p).length,
        /** What has happened since it was last asked. */
        hear: () => w.news.splice(0),
    };
}

/** How many have had an answer so far, and how many of those none worth having. */
export const tally = ({ totals: t }: Backend) => ({ came: t.ok + t.old + t.failed, lost: t.failed });
/** The share answered since a tally was taken; all of them, if there's been nobody. */
export function answeredSince(b: Backend, from: ReturnType<typeof tally>) {
    const { came, lost } = tally(b);
    return came > from.came ? 1 - (lost - from.lost) / (came - from.came) : 1;
}
