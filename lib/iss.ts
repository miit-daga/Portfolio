// The ISS's position, from wheretheiss.at, shared. The sky's drifting station
// (components/ui/animated-background.tsx) and the contact globe
// (components/ui/signal-globe.tsx) each ask for it at their own pace; one
// poll runs at the fastest pace anyone currently wants, and everyone is told
// what it brings, instead of each polling on its own timer.

type IssFix = {
    latitude: number;
    longitude: number;
    altitude: number;
    velocity: number;
    visibility?: string;
};

const URL = "https://api.wheretheiss.at/v1/satellites/25544";

type Sub = { every: number; onFix: (fix: IssFix) => void };
const subs = new Set<Sub>();
let last: { at: number; fix: IssFix } | null = null;
let inflight: Promise<IssFix | null> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
// requests in a row that brought nothing, and when the last of them ended
let failures = 0;
let failedAt = 0;
// while the service fails, the wait doubles each time, up to this
const LONGEST_WAIT = 5 * 60_000;
// a hover asks on every frame, so after a failure it hears "nothing" for this long
const HOVER_WAIT = 5000;

function fetchFix(): Promise<IssFix | null> {
    if (inflight) return inflight;
    inflight = fetch(URL, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
            if (d && Number.isFinite(d.latitude) && Number.isFinite(d.longitude)) {
                last = { at: Date.now(), fix: d as IssFix };
                subs.forEach((s) => s.onFix(last!.fix));
                return last.fix;
            }
            return null;
        })
        .catch(() => null)
        .then((fix) => {
            failures = fix ? 0 : failures + 1;
            failedAt = Date.now();
            inflight = null;
            return fix;
        });
    return inflight;
}

// Next poll: as soon as the most eager subscriber's interval has passed since
// the last fix. A hidden tab waits, and polls again once it is looked at. While
// the service fails (or there's no line), the same interval from the last try,
// doubling each time: never straight away again.
function schedule() {
    clearTimeout(timer);
    if (!subs.size) return;
    const every = Math.min(...[...subs].map((s) => s.every));
    // (failedAt is set to 0 to ask at once)
    const due = failures
        ? failedAt && failedAt + Math.min(every * 2 ** (failures - 1), Math.max(every, LONGEST_WAIT))
        : last && last.at + every;
    const wait = due ? Math.max(0, due - Date.now()) : 0;
    timer = setTimeout(() => {
        if (document.hidden) {
            const resume = () => {
                document.removeEventListener("visibilitychange", resume);
                schedule();
            };
            document.addEventListener("visibilitychange", resume);
            return;
        }
        fetchFix().finally(schedule);
    }, wait);
}

// Back online, or the tab is looked at again: worth asking at once
function again() {
    if (!failures || document.hidden) return;
    failures = 0;
    schedule();
}

/** Be told the ISS's position every `every` ms (or sooner, if someone else wants it sooner). */
export function subscribeIss(every: number, onFix: (fix: IssFix) => void): () => void {
    const sub: Sub = { every, onFix };
    if (!subs.size && typeof window !== "undefined") {
        window.addEventListener("online", again);
        document.addEventListener("visibilitychange", again);
    }
    subs.add(sub);
    failedAt = 0; // (someone new is asking: once at once, whatever went before)
    // a fix fresh enough for this subscriber is handed over at once
    if (last && Date.now() - last.at < every) onFix(last.fix);
    schedule();
    return () => {
        subs.delete(sub);
        if (!subs.size && typeof window !== "undefined") {
            window.removeEventListener("online", again);
            document.removeEventListener("visibilitychange", again);
        }
        schedule();
    };
}

/** The position now: the shared fix if it is at most `maxAge` ms old, otherwise a fresh one. */
export function issNow(maxAge = 10000): Promise<IssFix | null> {
    if (last && Date.now() - last.at < maxAge) return Promise.resolve(last.fix);
    if (failures && !inflight && Date.now() - failedAt < HOVER_WAIT) return Promise.resolve(null);
    return fetchFix();
}
