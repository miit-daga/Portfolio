// The hero's portrait is the largest thing a visitor waits for, so the sky's
// pictures (the planets, the astronaut's movements) are asked for once it's in,
// rather than sharing the line with it.

let done: () => void;
const portrait = new Promise<void>((resolve) => (done = resolve));

/** Called by the hero, when its portrait has arrived (or isn't going to). */
export const portraitIn = () => done();

/** Runs `run` once the portrait is in. Behind the entry screen nobody is waiting, so at once. */
export function afterPortrait(run: () => void) {
    if (!document.documentElement.hasAttribute("data-entered")) return run();
    // (never held for good, whatever happens to the hero)
    const late = window.setTimeout(done, 15_000);
    void portrait.then(() => {
        window.clearTimeout(late);
        run();
    });
}
