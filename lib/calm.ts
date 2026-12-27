// One shared rhythm for the page's slow motion: the sky, the small pulsing dots
// and glows, the globe. A browser redraws the whole window whenever anything on it
// changes, so ten slow things each moving in their own time cost ten times what
// they do moving together. Here they move together, 30 times a second, which slow
// motion doesn't show; and 15 when the window is open but someone is working in
// another one. (In a hidden tab the browser stops it altogether.)
//
// What follows a pointer or moves fast asks for every frame with `full`.

type Step = (now: number, beat: boolean) => void;
type Entry = { step: Step; full?: () => boolean; sky?: boolean };

const entries = new Set<Entry>();
let raf = 0;
let last = -Infinity;
// Behind the entry screen the page is built but asleep: nothing moves until the visitor goes in
let asleep = false;
// In the solar system view the page is out of sight, and only the sky moves: its Moon,
// gauges, globe and glows hold still from the press until the Sun is home again, so
// none of them takes time from its glide
let resting = false;
export const pageResting = () => resting;
export function setPageResting(on: boolean) {
    resting = on;
    document.documentElement.toggleAttribute("data-page-resting", on);
}

// Behind the command menu, which blurs it, everything holds still, the sky as well: a
// moving page would have to be blurred afresh, all of it, at every step
let behind = false;
export function setBehindMenu(on: boolean) {
    behind = on;
    document.documentElement.toggleAttribute("data-behind-menu", on);
}

let nap = 0;
const run = () => {
    cancelAnimationFrame(raf);
    window.clearTimeout(nap);
    if (entries.size && !asleep) raf = requestAnimationFrame(frame);
};
const beatMs = () => (document.hasFocus() ? 1000 / 30 : 1000 / 15);
const EARLY_MS = 11; // it's up this long before the next beat, to be there for the screen's next frame
/** Till the next beat it sleeps, unless something wants every frame: only being asked for one, a browser goes over the whole page again. */
function next(hurry: boolean) {
    const wait = last + beatMs() - EARLY_MS - performance.now();
    if (hurry || wait < 4) raf = requestAnimationFrame(frame);
    else nap = window.setTimeout(() => (raf = requestAnimationFrame(frame)), wait);
}

export const isAsleep = () => asleep;
export function setAsleep(on: boolean) {
    if (on === asleep) return;
    asleep = on;
    run();
}

const frame = (now: number) => {
    // (7 ms of give: screens don't refresh in exact multiples of the beat)
    const beat = now - last >= beatMs() - 7;
    if (beat) last = now;
    let hurry = false;
    for (const e of behind ? [] : [...entries]) {
        if (resting && !e.sky) continue;
        const full = e.full?.() ?? false;
        hurry ||= full;
        if (beat || full) e.step(now, beat);
    }
    // (one that was dropped by the others' steps, or the page put to sleep, has stopped it)
    if (entries.size && !asleep) next(hurry);
};

/** Calls `step` on every beat, and on every frame while `full` says so (`sky`: while the page rests, too). Returns its undo. */
export function onBeat(step: Step, full?: () => boolean, sky = false) {
    const entry = { step, full, sky };
    entries.add(entry);
    if (entries.size === 1) run();
    return () => {
        entries.delete(entry);
        if (!entries.size) run(); // (which stops it)
    };
}
