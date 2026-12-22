// One shared rhythm for the page's slow motion: the sky, the small pulsing dots
// and glows, the globe. A browser redraws the whole window whenever anything on it
// changes, so ten slow things each moving in their own time cost ten times what
// they do moving together. Here they move together, 30 times a second, which slow
// motion doesn't show; and 15 when the window is open but someone is working in
// another one. (In a hidden tab the browser stops it altogether.)
//
// What follows a pointer or moves fast asks for every frame with `full`.

type Step = (now: number, beat: boolean) => void;
type Entry = { step: Step; full?: () => boolean };

const entries = new Set<Entry>();
let raf = 0;
let last = -Infinity;
// Behind the entry screen the page is built but asleep: nothing moves until the visitor goes in
let asleep = false;

const run = () => {
    cancelAnimationFrame(raf);
    if (entries.size && !asleep) raf = requestAnimationFrame(frame);
};

export const isAsleep = () => asleep;
export function setAsleep(on: boolean) {
    if (on === asleep) return;
    asleep = on;
    run();
}

const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    // (7 ms of give: screens don't refresh in exact multiples of the beat)
    const beat = now - last >= (document.hasFocus() ? 1000 / 30 : 1000 / 15) - 7;
    if (beat) last = now;
    for (const e of [...entries]) if (beat || e.full?.()) e.step(now, beat);
};

/** Calls `step` on every beat, and on every frame while `full` says so. Returns its undo. */
export function onBeat(step: Step, full?: () => boolean) {
    const entry = { step, full };
    entries.add(entry);
    if (entries.size === 1) run();
    return () => {
        entries.delete(entry);
        if (!entries.size) run();
    };
}
